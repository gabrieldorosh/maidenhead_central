import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';

export const dynamic = 'force-dynamic';

// Calendar sync runs daily; allow a missed run before calling it stale
const SYNC_STALE_HOURS = 36;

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
        checks.database = 'ok';
        checks.calendarSync = stale === 0 ? 'ok' : 'failing';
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
