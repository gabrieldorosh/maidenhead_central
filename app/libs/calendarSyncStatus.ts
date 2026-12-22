// Calendar sync status (#51): what the last sync did, or why it failed, saved
// on the listing so admins can see it on the settings page and listing cards.
// Pure, so client components can use it; saving lives in calendarSyncStatus.server.ts.

// It syncs at least daily; allow a missed run before calling a feed stale
export const SYNC_STALE_HOURS = 36;

export interface SyncCounts {
    created: number;
    updated: number;
    deleted: number;
}

export function summariseSync({ created, updated, deleted }: SyncCounts): string {
    return `${created} new, ${updated} changed, ${deleted} removed`;
}

export type SyncTone = 'off' | 'never' | 'ok' | 'stale' | 'error';

export interface SyncStatusInput {
    icsUrl?: string | null;
    lastIcsSyncAt?: string | Date | null;
    lastIcsSyncSummary?: string | null;
    lastIcsSyncError?: string | null;
    lastIcsSyncErrorAt?: string | Date | null;
}

export interface SyncStatus {
    tone: SyncTone;
    // Short label for a badge
    label: string;
    // A sentence for the settings page
    detail: string;
}

const ukDateTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
});

export function formatSyncTime(value: string | Date): string {
    return ukDateTime.format(new Date(value));
}

export function describeSyncStatus(listing: SyncStatusInput, now = new Date()): SyncStatus {
    if (!listing.icsUrl) {
        return { tone: 'off', label: 'No calendar sync', detail: 'No Airbnb calendar is connected.' };
    }

    const lastOk = listing.lastIcsSyncAt ? new Date(listing.lastIcsSyncAt) : null;
    const lastError = listing.lastIcsSyncErrorAt ? new Date(listing.lastIcsSyncErrorAt) : null;

    if (listing.lastIcsSyncError && (!lastOk || !lastError || lastError >= lastOk)) {
        const when = lastError ? ` on ${formatSyncTime(lastError)}` : '';
        const since = lastOk ? ` Last good sync ${formatSyncTime(lastOk)}.` : ' It has never synced.';
        return {
            tone: 'error',
            label: 'Calendar sync failing',
            detail: `The last sync failed${when}: ${listing.lastIcsSyncError}.${since}`,
        };
    }

    if (!lastOk) {
        return { tone: 'never', label: 'Not synced yet', detail: 'Connected, but not synced yet. It syncs by itself through the day, or press Sync now.' };
    }

    const summary = listing.lastIcsSyncSummary ? ` (${listing.lastIcsSyncSummary})` : '';
    if (now.getTime() - lastOk.getTime() > SYNC_STALE_HOURS * 60 * 60 * 1000) {
        return {
            tone: 'stale',
            label: 'Calendar sync overdue',
            detail: `Last synced ${formatSyncTime(lastOk)}${summary}. The automatic sync hasn't run since, so check the cron job.`,
        };
    }

    return { tone: 'ok', label: 'Airbnb calendar synced', detail: `Last synced ${formatSyncTime(lastOk)}${summary}.` };
}
