import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { SYNC_STALE_HOURS } from '@/app/libs/calendarSyncStatus';

const HOUR = 60 * 60 * 1000;

export const dynamic = 'force-dynamic';

/**
 * Health check for outside monitoring (#69): 200 when the database is
 * reachable, every listing with a calendar feed synced recently, and the job
 * that emails guests is running, else 503. Public, so it only says what failed, never any data.
 */
export async function GET() {
    const checks: Record<string, 'ok' | 'failing'> = {};

    let databaseMs: number | null = null;

    try {
        // Time for one question and answer, to see how far away the database is
        await prisma.$runCommandRaw({ ping: 1 });
        const started = performance.now();
        await prisma.$runCommandRaw({ ping: 1 });
        databaseMs = Math.round(performance.now() - started);

        const now = Date.now();
        const staleBefore = new Date(now - SYNC_STALE_HOURS * 60 * 60 * 1000);
        // Never synced (null or no field at all) or not recently
        const notSynced = (field: string) => [{ [field]: null }, { [field]: { isSet: false } }, { [field]: { lt: staleBefore } }];
        const [stale, staleFeeds, job, untold] = await Promise.all([
            prisma.listing.count({ where: { icsUrl: { not: null }, OR: notSynced('lastIcsSyncAt') } }),
            // Extra calendars (#43) too
            prisma.listingCalendarFeed.count({ where: { OR: notSynced('lastSyncAt') } }),
            prisma.jobRun.findUnique({ where: { id: 'check-in' } }),
            // Requests the hosts weren't told about
            prisma.bookingRequest.count({ where: { hostEmailPending: true, status: 'PENDING', createdAt: { lt: new Date(now - HOUR) } } }),
        ]);
        checks.database = 'ok';
        checks.calendarSync = stale + staleFeeds === 0 ? 'ok' : 'failing';
        // Door codes and reminders depend on the 15-minute job running cleanly
        checks.guestEmailJob = job && !job.lastError && now - job.finishedAt.getTime() < HOUR ? 'ok' : 'failing';
        checks.requestEmails = untold === 0 ? 'ok' : 'failing';
    } catch (error) {
        console.error('Health check database error:', error);
        checks.database = 'failing';
    }

    const ok = Object.values(checks).every((value) => value === 'ok');
    return NextResponse.json(
        { ok, checks, databaseMs, time: new Date().toISOString() },
        { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } }
    );
}
