import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdminFor } from '@/app/libs/admin';
import calendarSync from '@/app/libs/calendarSync';
import { recordFeedSyncFailure, recordFeedSyncSuccess, syncErrorText } from '@/app/libs/calendarSyncStatus.server';

/** Admins sync one extra calendar now. */
export async function POST(
    _request: Request,
    { params }: { params: Promise<{ listingId: string; feedId: string }> }
) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;
    const { listingId, feedId } = ids;

    const feed = await prisma.listingCalendarFeed.findFirst({ where: { id: feedId, listingId }, select: { id: true, url: true } });
    if (!feed) return NextResponse.json({ error: 'Calendar not found' }, { status: 404 });

    try {
        const result = await calendarSync({ listingId, icsUrl: feed.url, feedId: feed.id, allowEmpty: true });
        await recordFeedSyncSuccess(feed.id, result);
        return NextResponse.json({ result });
    } catch (error: unknown) {
        console.error('Calendar feed sync error:', error);
        await recordFeedSyncFailure(feed.id, error);
        return NextResponse.json({ error: syncErrorText(error) }, { status: 502 });
    }
}
