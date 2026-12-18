import prisma from './prismadb';
import { describeError, redact } from './alerts';
import { summariseSync, SyncCounts } from './calendarSyncStatus';

const MAX_ERROR_LENGTH = 300;

// Short, safe text for an admin page: no feed tokens, no stack traces
export function syncErrorText(error: unknown): string {
    const text = redact(describeError(error))
        .replace(/^Calendar sync failed:\s*/i, '')
        .replace(/https?:\/\/\S+/g, '[feed URL]')
        .trim();
    return (text || 'Unknown error').slice(0, MAX_ERROR_LENGTH);
}

export async function recordSyncSuccess(listingId: string, counts: SyncCounts, now = new Date()) {
    await prisma.listing.update({
        where: { id: listingId },
        data: {
            lastIcsSyncAt: now,
            lastIcsSyncSummary: summariseSync(counts),
            lastIcsSyncError: null,
            lastIcsSyncErrorAt: null,
        },
    });
}

// Best effort: a failure to record the failure must not hide the original error
export async function recordSyncFailure(listingId: string, error: unknown, now = new Date()) {
    try {
        await prisma.listing.update({
            where: { id: listingId },
            data: { lastIcsSyncError: syncErrorText(error), lastIcsSyncErrorAt: now },
        });
    } catch (recordError) {
        console.error(`Couldn't record sync failure for listing ${listingId}:`, recordError);
    }
}


// The same, for an extra calendar feed (#43)
export async function recordFeedSyncSuccess(feedId: string, counts: SyncCounts, now = new Date()) {
    await prisma.listingCalendarFeed.update({
        where: { id: feedId },
        data: { lastSyncAt: now, lastSyncSummary: summariseSync(counts), lastSyncError: null, lastSyncErrorAt: null },
    });
}

export async function recordFeedSyncFailure(feedId: string, error: unknown, now = new Date()) {
    try {
        await prisma.listingCalendarFeed.update({
            where: { id: feedId },
            data: { lastSyncError: syncErrorText(error), lastSyncErrorAt: now },
        });
    } catch (recordError) {
        console.error(`Couldn't record sync failure for calendar feed ${feedId}:`, recordError);
    }
}
