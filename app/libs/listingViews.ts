import { findBySlug } from './listingAddress';
import { isObjectId } from './objectId';

// Listing page views from Vercel Web Analytics, which the site already uses.
// https://vercel.com/docs/analytics/web-analytics-api
const VIEWS_URL = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate';

// The free Vercel plan keeps a month
export const VIEW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

interface ViewedListing {
    id: string;
    title: string;
    slug?: string | null;
    oldSlugs?: string[];
}

interface PathViews {
    requestPath?: string;
    pageviews?: number;
}

// Adds up views per home. A home can have several addresses: its current one,
// ones it used before, and its id. Hosts' manage pages don't count.
export function viewsByHome(rows: PathViews[], listings: ViewedListing[]): Record<string, number> {
    const views: Record<string, number> = Object.fromEntries(listings.map((l) => [l.id, 0]));
    for (const { requestPath, pageviews } of rows) {
        const address = requestPath?.match(/^\/listings\/([^/]+)\/?$/)?.[1];
        if (!address) continue;
        const listing = isObjectId(address)
            ? listings.find((l) => l.id === address.toLowerCase())
            : findBySlug(listings, address);
        if (listing) views[listing.id] += pageviews ?? 0;
    }
    return views;
}

// Null when it isn't set up or Vercel can't be reached: the page works without it
export async function getListingViews(listings: ViewedListing[], now = new Date()): Promise<Record<string, number> | null> {
    const token = process.env.VERCEL_ANALYTICS_TOKEN?.trim();
    const projectId = process.env.VERCEL_ANALYTICS_PROJECT_ID?.trim();
    if (!token || !projectId) return null;

    const day = (time: number) => new Date(time).toISOString().slice(0, 10);
    const params = new URLSearchParams({
        projectId,
        by: 'requestPath',
        since: day(now.getTime() - (VIEW_DAYS - 1) * DAY_MS),
        until: day(now.getTime()),
        filter: "startswith(requestPath, '/listings/')",
        limit: '100',
    });
    try {
        const response = await fetch(`${VIEWS_URL}?${params}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(5000),
            next: { revalidate: 3600 },
        });
        if (!response.ok) throw new Error(`Vercel answered ${response.status}`);
        const { data } = await response.json();
        if (!Array.isArray(data)) throw new Error('Unexpected answer from Vercel');
        return viewsByHome(data, listings);
    } catch (error) {
        console.error('Could not load listing page views:', error instanceof Error ? error.message : error);
        return null;
    }
}
