import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { SYNC_STALE_HOURS } from '@/app/libs/calendarSyncStatus';

export const dynamic = 'force-dynamic';

/**
 * Health check for outside monitoring (#69): 200 when the database is
 * reachable and every listing with a calendar feed synced recently, else
 * 503. Public, so it only says what failed, never any data.
 */
export async function GET() {
    const checks: Record<string, 'ok' | 'failing'> = {};

    try {
        const staleBefore = new Date(Date.now() - SYNC_STALE_HOURS * 60 * 60 * 1000);
        const stale = await prisma.listing.count({
            where: {
                icsUrl: { not: null },
                // Never synced (null or no field at all) or not recently
                OR: [
                    { lastIcsSyncAt: null },
                    { lastIcsSyncAt: { isSet: false } },
                    { lastIcsSyncAt: { lt: staleBefore } },
                ],
            },
        });
        // Extra calendars (#43) too
        const staleFeeds = await prisma.listingCalendarFeed.count({
            where: {
                OR: [
                    { lastSyncAt: null },
                    { lastSyncAt: { isSet: false } },
                    { lastSyncAt: { lt: staleBefore } },
                ],
            },
        });
        checks.database = 'ok';
        checks.calendarSync = stale + staleFeeds === 0 ? 'ok' : 'failing';
    } catch (error) {
        console.error('Health check database error:', error);
        checks.database = 'failing';
    }

    const ok = Object.values(checks).every((value) => value === 'ok');
    return NextResponse.json(
        { ok, checks, time: new Date().toISOString() },
        { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
    );
}
