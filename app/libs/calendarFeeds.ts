// Extra calendar feeds per listing (#43). Pure helpers; see calendarSync.ts.
import { ICS_URL_ERROR, isAllowedIcsUrl } from './icsUrl';

export const MAX_EXTRA_FEEDS = 5;
const MAX_NAME_LENGTH = 40;

type Result = { ok: true; name: string; url: string } | { ok: false; error: string };

// Strips the query string (the provider's token) so a URL can be compared
function withoutQuery(url: string): string {
    try {
        const parsed = new URL(url);
        return `${parsed.hostname.toLowerCase()}${parsed.pathname}`;
    } catch {
        return url;
    }
}

export function validateNewFeed(
    input: { name?: unknown; url?: unknown },
    existingUrls: (string | null | undefined)[],
    feedCount: number
): Result {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const url = typeof input.url === 'string' ? input.url.trim() : '';

    if (!name) return { ok: false, error: 'Give the calendar a name, like "Booking.com"' };
    if (name.length > MAX_NAME_LENGTH) return { ok: false, error: `Keep the name to ${MAX_NAME_LENGTH} characters or fewer` };
    if (!isAllowedIcsUrl(url)) return { ok: false, error: ICS_URL_ERROR };
    if (feedCount >= MAX_EXTRA_FEEDS) return { ok: false, error: `A home can have up to ${MAX_EXTRA_FEEDS} extra calendars` };

    const key = withoutQuery(url);
    if (existingUrls.some((existing) => existing && withoutQuery(existing) === key)) {
        return { ok: false, error: 'This calendar is already connected to this home' };
    }

    return { ok: true, name, url };
}

// What an admin page may show about a feed URL: the provider's host, never the token
export function feedHost(url: string): string {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return 'unknown';
    }
}

type FeedRow = {
    id: string;
    name: string;
    url: string;
    lastSyncAt: Date | null;
    lastSyncSummary: string | null;
    lastSyncError: string | null;
    lastSyncErrorAt: Date | null;
};

// Never send the URL itself back: it contains the provider's token
export function toPublicFeed(feed: FeedRow) {
    return {
        id: feed.id,
        name: feed.name,
        host: feedHost(feed.url),
        lastSyncAt: feed.lastSyncAt,
        lastSyncSummary: feed.lastSyncSummary,
        lastSyncError: feed.lastSyncError,
        lastSyncErrorAt: feed.lastSyncErrorAt,
    };
}

export type PublicFeed = ReturnType<typeof toPublicFeed>;

