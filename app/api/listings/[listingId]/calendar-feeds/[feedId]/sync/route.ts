import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import calendarSync from '@/app/libs/calendarSync';
import { recordFeedSyncFailure, recordFeedSyncSuccess, syncErrorText } from '@/app/libs/calendarSyncStatus.server';

const isObjectId = (value?: string) => !!value && /^[a-f0-9]{24}$/i.test(value);

/** Admins sync one extra calendar now. */
export async function POST(
    _request: Request,
    { params }: { params: Promise<{ listingId?: string; feedId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId, feedId } = await params;
    if (!isObjectId(listingId) || !isObjectId(feedId)) {
        return NextResponse.json({ error: 'Calendar not found' }, { status: 404 });
    }

    const feed = await prisma.listingCalendarFeed.findFirst({ where: { id: feedId, listingId }, select: { id: true, url: true } });
    if (!feed) return NextResponse.json({ error: 'Calendar not found' }, { status: 404 });

    try {
        const result = await calendarSync({ listingId: listingId!, icsUrl: feed.url, feedId: feed.id, allowEmpty: true });
        await recordFeedSyncSuccess(feed.id, result);
        return NextResponse.json({ result });
    } catch (error: unknown) {
        console.error('Calendar feed sync error:', error);
        await recordFeedSyncFailure(feed.id, error);
        return NextResponse.json({ error: syncErrorText(error) }, { status: 502 });
    }
}
