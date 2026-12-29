import type { Listing } from '@prisma/client';

/**
 * A home as pages get it: dates as text, and without its secrets (the calendar
 * links and sync details) unless the page is for admins. Every home that
 * reaches a browser goes through here.
 */
export const toSafeListing = <T extends Listing>(listing: T, includePrivate = false) => ({
    ...listing,
    createdAt: listing.createdAt.toISOString(),
    lastIcsSyncAt: listing.lastIcsSyncAt?.toISOString() ?? null,
    icsUrl: includePrivate ? listing.icsUrl : null,
    icalExportToken: includePrivate ? listing.icalExportToken : null,
    lastIcsSyncSummary: includePrivate ? listing.lastIcsSyncSummary : null,
    lastIcsSyncError: includePrivate ? listing.lastIcsSyncError : null,
    lastIcsSyncErrorAt: includePrivate ? listing.lastIcsSyncErrorAt?.toISOString() ?? null : null,
});
