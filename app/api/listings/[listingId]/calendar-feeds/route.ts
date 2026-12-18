import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { toPublicFeed, validateNewFeed } from '@/app/libs/calendarFeeds';

export const dynamic = 'force-dynamic';

const isObjectId = (value?: string) => !!value && /^[a-f0-9]{24}$/i.test(value);

const feedSelect = {
    id: true, name: true, url: true, lastSyncAt: true, lastSyncSummary: true, lastSyncError: true, lastSyncErrorAt: true,
} as const;

/** Admins list a listing's extra calendar feeds (#43). */
export async function GET(_request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!isObjectId(listingId)) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

    const feeds = await prisma.listingCalendarFeed.findMany({
        where: { listingId },
        select: feedSelect,
        orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json(feeds.map(toPublicFeed), { headers: { 'Cache-Control': 'no-store' } });
}

/** Admins connect another calendar, e.g. Booking.com. Body: { name, url } */
export async function POST(request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!isObjectId(listingId)) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

    const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true, icsUrl: true, calendarFeeds: { select: { url: true } } },
    });
    if (!listing) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });

    const body = await request.json().catch(() => ({}));
    const result = validateNewFeed(
        body ?? {},
        [listing.icsUrl, ...listing.calendarFeeds.map((f) => f.url)],
        listing.calendarFeeds.length
    );
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

    const feed = await prisma.listingCalendarFeed.create({
        data: { listingId: listing.id, name: result.name, url: result.url },
        select: feedSelect,
    });
    return NextResponse.json(toPublicFeed(feed), { status: 201 });
}
