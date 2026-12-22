import { isDemoMode } from './demo';
import prisma from './prismadb';
import calendarSync from './calendarSync';
import { recordFeedSyncFailure, recordFeedSyncSuccess, recordSyncFailure, recordSyncSuccess } from './calendarSyncStatus.server';

// Checks a home's Airbnb and other calendars when it matters (someone looks at
// the home, sends a request, or a host accepts one), as well as on a timer. A
// cool-down stops a busy page from asking Airbnb over and over.

const MINUTE = 60 * 1000;
export const COOLDOWN = {
    visit: 15 * MINUTE, // someone opens the home's page
    hostVisit: 5 * MINUTE, // a host opens Bookings
    request: 2 * MINUTE, // a guest sends a request
    timer: 30 * MINUTE,
} as const;

// Short enough that a guest or host isn't left waiting on Airbnb
const ON_DEMAND_TIMEOUT_MS = 8000;

export type FreshnessResult = 'fresh' | 'synced' | 'failed' | 'no-calendar';

/** Syncs every calendar connected to the home, whatever the cool-down. */
export async function syncListingCalendars(listingId: string, timeoutMs = ON_DEMAND_TIMEOUT_MS): Promise<FreshnessResult> {
    if (isDemoMode()) return 'no-calendar';
    const listing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { icsUrl: true, calendarFeeds: { select: { id: true, url: true } } },
    });
    if (!listing || (!listing.icsUrl && listing.calendarFeeds.length === 0)) return 'no-calendar';

    let failed = false;
    if (listing.icsUrl) {
        try {
            await recordSyncSuccess(listingId, await calendarSync({ listingId, icsUrl: listing.icsUrl, timeoutMs }));
        } catch (error) {
            failed = true;
            await recordSyncFailure(listingId, error);
        }
    }
    for (const feed of listing.calendarFeeds) {
        try {
            await recordFeedSyncSuccess(feed.id, await calendarSync({ listingId, icsUrl: feed.url, feedId: feed.id, timeoutMs }));
        } catch (error) {
            failed = true;
            await recordFeedSyncFailure(feed.id, error);
        }
    }
    return failed ? 'failed' : 'synced';
}

/** Syncs the home unless it was checked within the cool-down. Never throws. */
export async function syncIfStale(listingId: string, cooldownMs: number, now = new Date()): Promise<FreshnessResult> {
    if (isDemoMode()) return 'no-calendar';
    try {
        // Claimed in one step, so visitors arriving together cause one sync
        const { count } = await prisma.listing.updateMany({
            where: {
                id: listingId,
                OR: [
                    { calendarCheckedAt: null },
                    { calendarCheckedAt: { isSet: false } },
                    { calendarCheckedAt: { lt: new Date(now.getTime() - cooldownMs) } },
                ],
            },
            data: { calendarCheckedAt: now },
        });
        return count === 1 ? await syncListingCalendars(listingId) : 'fresh';
    } catch (error) {
        console.error(`Calendar check failed for listing ${listingId}:`, error);
        return 'failed';
    }
}

/** Every home that isn't archived, at the same time, each with the cool-down. */
export async function syncAllIfStale(cooldownMs: number, now = new Date()): Promise<Record<FreshnessResult, number>> {
    const totals: Record<FreshnessResult, number> = { fresh: 0, synced: 0, failed: 0, 'no-calendar': 0 };
    if (isDemoMode()) return totals;
    const listings = await prisma.listing.findMany({ select: { id: true, visibility: true } });
    const results = await Promise.all(
        listings.filter((l) => l.visibility !== 'archived').map((l) => syncIfStale(l.id, cooldownMs, now))
    );
    for (const result of results) totals[result]++;
    return totals;
}
