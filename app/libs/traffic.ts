// Visitor figures for the analytics page: periods to choose, and the names and
// totals made from what Vercel sends. Pure, so it can be tested on its own.
import { findBySlug, listingSlug } from './listingAddress';
import { isObjectId } from './objectId';
import type { CountRow } from './trends';
import { DAY_MS, ukDateKey } from './ukTime';

// Hosts' own visits were counted, and booking steps weren't, until this day
export const COUNTING_SINCE = '2027-01-02';

export const PERIODS = [
    { key: '7', label: '7 days' },
    { key: '30', label: '30 days' },
    { key: '90', label: '90 days' },
    { key: 'year', label: '12 months' },
] as const;

export type PeriodKey = (typeof PERIODS)[number]['key'];

export const readPeriod = (value?: string): PeriodKey => PERIODS.find((p) => p.key === value)?.key ?? '30';

export interface Period {
    unit: 'day' | 'month';
    current: string[]; // days (YYYY-MM-DD) or months (YYYY-MM), oldest first
    previous: string[] | null; // as many just before; null for a year, as Vercel keeps 12 months
}

/** Ends today. Vercel's days are UTC ones, so these are too. */
export function buildPeriod(key: PeriodKey, now: Date): Period {
    if (key === 'year') {
        const current = Array.from({ length: 12 }, (_, i) =>
            new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7));
        return { unit: 'month', current, previous: null };
    }
    const length = Number(key);
    const daysBack = (from: number) => Array.from({ length }, (_, i) =>
        new Date(now.getTime() - (from - 1 - i) * DAY_MS).toISOString().slice(0, 10));
    return { unit: 'day', current: daysBack(length), previous: daysBack(length * 2) };
}

/** First and last day of a run of days or months. */
export function span(keys: string[], now: Date): { since: string; until: string } {
    const last = keys[keys.length - 1];
    return {
        since: keys[0].length === 7 ? `${keys[0]}-01` : keys[0],
        until: last.length === 7 ? now.toISOString().slice(0, 10) : last,
    };
}

/** One number per day or month, with 0 where there are no rows. */
export function spread<T>(keys: string[], rows: T[], keyOf: (row: T) => string, amount: (row: T) => number): number[] {
    const totals = new Map(keys.map((key) => [key, 0]));
    for (const row of rows) {
        const key = keyOf(row).slice(0, keys[0].length);
        if (totals.has(key)) totals.set(key, totals.get(key)! + amount(row));
    }
    return [...totals.values()];
}

export const countByDate = (keys: string[], dates: Date[]) => spread(keys, dates, (date) => ukDateKey(date), () => 1);

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Change from one figure to another, e.g. 0.25 for a quarter more. Null with nothing to compare. */
export const change = (now: number, before: number): number | null => (before > 0 ? now / before - 1 : null);

type Steps = Record<'dates' | 'form' | 'sent' | 'whatsapp', number>;

export interface Traffic {
    visitors: number[];
    views: number[];
    before: { visitors: number[]; views: number[] } | null;
    homeVisitors: number; // who opened a home's page
    steps: Steps | null; // null when they couldn't be loaded
    stepsBefore: (Steps & { home: number }) | null; // null too when they weren't counted yet
    // Visitors by name, each with the period before
    sources: CountRow[];
    pages: CountRow[];
    devices: CountRow[];
    browsers: CountRow[];
    countries: CountRow[];
}

/** Adds up rows that turn out to have the same name, most visitors first. Rows named null are left out. */
export function nameRows<T extends { visitors?: number }>(rows: T[], name: (row: T) => string | null): CountRow[] {
    const totals = new Map<string, number>();
    for (const row of rows) {
        const label = name(row);
        if (label !== null && row.visitors) totals.set(label, (totals.get(label) ?? 0) + row.visitors);
    }
    return [...totals].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

const SITES: [RegExp, string][] = [
    [/(^|\.)google\./, 'Google'],
    [/(^|\.)bing\.com$/, 'Bing'],
    [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
    [/(^|\.)yahoo\./, 'Yahoo'],
    [/(^|\.)ecosia\.org$/, 'Ecosia'],
    [/(^|\.)instagram\.com$/, 'Instagram'],
    [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, 'Facebook'],
    [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp'],
    [/(^|\.)airbnb\./, 'Airbnb'],
    [/(^|\.)(chatgpt\.com|openai\.com)$/, 'ChatGPT'],
];

// Coming back from our own pages, logging in or paying isn't arriving from somewhere
const NOT_A_SOURCE = /(^|\.)(maidenheadcentral\.com|maidenhead-central[a-z0-9-]*\.vercel\.app|accounts\.google\.com|vercel\.com|sumup\.com)$/;

export function sourceName(host?: string | null): string | null {
    if (host === 'Others') return 'Other websites';
    if (!host) return 'Direct or unknown';
    if (NOT_A_SOURCE.test(host)) return null;
    return SITES.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^www\./, '');
}

export function deviceName(device?: string | null): string {
    return { mobile: 'Phone', tablet: 'Tablet', desktop: 'Computer' }[device?.toLowerCase() ?? ''] ?? 'Other';
}

export function browserName(browser?: string | null): string {
    if (!browser || browser === 'Others') return 'Other';
    return browser.replace(/^Mobile /, '').replace(/ Mobile$/, '');
}

const regions = new Intl.DisplayNames('en-GB', { type: 'region' });

export function countryName(code?: string | null): string {
    return code && /^[A-Z]{2}$/.test(code) ? regions.of(code) ?? code : code === 'Others' ? 'Other countries' : 'Unknown';
}

export interface AddressedHome {
    id: string;
    title: string;
    slug?: string | null;
    oldSlugs?: string[];
}

const PAGES: Record<string, string> = {
    '/': 'Home page', '/about': 'About us', '/faq': 'FAQs', '/contact': 'Contact us', '/check-in': 'Check-in help',
    '/privacy': 'Privacy policy', '/terms': 'Booking terms',
};

/** Guest pages by name; null for the host area and anything else. */
export function pageName(path: string | undefined, homes: AddressedHome[]): string | null {
    const clean = path && path.length > 1 ? path.replace(/\/$/, '') : path;
    const address = clean?.match(/^\/listings\/([^/]+)$/)?.[1];
    if (!address) return PAGES[clean ?? ''] ?? null;
    const home = isObjectId(address) ? homes.find((h) => h.id === address.toLowerCase()) : findBySlug(homes, address);
    return home?.title ?? null;
}

/** Every address a home's page has had. */
export const homePaths = (home: AddressedHome) =>
    [...new Set([listingSlug(home), ...(home.oldSlugs ?? []), home.id])].map((address) => `/listings/${address}`);
