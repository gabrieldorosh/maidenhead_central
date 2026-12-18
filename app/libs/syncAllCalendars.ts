import { DEMO_SYNC_OFF_MESSAGE, isDemoMode } from '@/app/libs/demo';
import prisma from '@/app/libs/prismadb';
import calendarSync from '@/app/libs/calendarSync';
import { describeError, sendAlert } from '@/app/libs/alerts';
import {
    recordFeedSyncFailure,
    recordFeedSyncSuccess,
    recordSyncFailure,
    recordSyncSuccess,
} from '@/app/libs/calendarSyncStatus.server';

interface SyncJob {
    listingId: string;
    title: string; // for results and alerts, e.g. "Stonefield Park" or "Stonefield Park (Booking.com)"
    icsUrl: string;
    feedId: string | null;
}

interface SyncResult {
    listingId: string;
    feedId: string | null;
    title: string;
    status: 'success' | 'error';
    error?: string;
}

// Syncs every listing's main calendar and every extra feed (#43), one at a time
export default async function syncAllCalendars() {
    if (isDemoMode()) {
        return { message: DEMO_SYNC_OFF_MESSAGE, results: [] as SyncResult[], synced: 0, failed: 0 };
    }

    const [listings, feeds] = await Promise.all([
        prisma.listing.findMany({
            where: { icsUrl: { not: null } },
            select: { id: true, icsUrl: true, title: true },
        }),
        prisma.listingCalendarFeed.findMany({
            select: { id: true, name: true, url: true, listingId: true, listing: { select: { title: true } } },
        }),
    ]);

    const jobs: SyncJob[] = [
        ...listings.map((l) => ({ listingId: l.id, title: l.title, icsUrl: l.icsUrl!, feedId: null })),
        ...feeds.map((f) => ({ listingId: f.listingId, title: `${f.listing.title} (${f.name})`, icsUrl: f.url, feedId: f.id })),
    ];

    if (jobs.length === 0) {
        return {
            message: 'No listings with ICS URLs found',
            results: [],
            synced: 0,
            failed: 0
        };
    }

    const results: SyncResult[] = [];

    for (const job of jobs) {
        try {
            const counts = await calendarSync({ listingId: job.listingId, icsUrl: job.icsUrl, feedId: job.feedId });
            if (job.feedId) {
                await recordFeedSyncSuccess(job.feedId, counts);
            } else {
                await recordSyncSuccess(job.listingId, counts);
            }
            results.push({ listingId: job.listingId, feedId: job.feedId, title: job.title, status: 'success' });
        } catch (error: unknown) {
            console.error(`Failed to sync ${job.title} (${job.listingId}):`, error);
            if (job.feedId) {
                await recordFeedSyncFailure(job.feedId, error);
            } else {
                await recordSyncFailure(job.listingId, error);
            }
            results.push({ listingId: job.listingId, feedId: job.feedId, title: job.title, status: 'error', error: describeError(error) });
        }
    }

    const failed = results.filter((r) => r.status === 'error');
    const synced = results.length - failed.length;

    if (failed.length > 0) {
        await sendAlert(
            `Calendar sync failed for ${failed.length} of ${jobs.length} calendar(s)`,
            failed.map((r) => `${r.title}: ${describeError(r.error)}`)
        );
    }

    return {
        message: `Sync completed: ${synced} successful, ${failed.length} failed`,
        results,
        synced,
        failed: failed.length
    };
}
