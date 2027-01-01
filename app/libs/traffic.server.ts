import { isDemoMode } from './demo';
import { demoTraffic } from './demoTraffic';
import {
    AddressedHome, countryName, deviceName, homePaths, nameRows, pageName, Period, sourceName, span, spread, sum, Traffic,
} from './traffic';
import { Step, STEP } from './visitCounting';

// Visitor figures from Vercel Web Analytics.
// https://vercel.com/docs/analytics/web-analytics-api
const API = 'https://api.vercel.com/v1/query/web-analytics';

interface Row {
    timestamp?: string;
    requestPath?: string;
    referrerHostname?: string;
    deviceType?: string;
    country?: string;
    eventName?: string;
    pageviews?: number;
    visitors?: number;
}

const quoted = (value: string) => `'${value.replace(/'/g, "''")}'`;

async function query(dataset: 'visits' | 'events', params: Record<string, string>): Promise<Row[]> {
    const search = new URLSearchParams({ projectId: process.env.VERCEL_ANALYTICS_PROJECT_ID!.trim(), limit: '100' });
    for (const [name, value] of Object.entries(params)) if (value) search.set(name, value);
    const response = await fetch(`${API}/${dataset}/aggregate?${search}`, {
        headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN!.trim()}` },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 900 },
    });
    if (!response.ok) throw new Error(`Vercel answered ${response.status}`);
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error('Unexpected answer from Vercel');
    return data;
}

/** Null when it isn't set up or Vercel can't be reached. A smaller part that fails is only left out. */
export async function getTraffic(period: Period, homes: AddressedHome[], home: AddressedHome | null, now: Date): Promise<Traffic | null> {
    if (isDemoMode()) return demoTraffic(period, homes, home);
    if (!process.env.VERCEL_ANALYTICS_TOKEN?.trim() || !process.env.VERCEL_ANALYTICS_PROJECT_ID?.trim()) return null;

    const warn = (error: unknown) => console.error('Could not load visitor figures:', error instanceof Error ? error.message : error);
    const optional = (rows: Promise<Row[]>) => rows.catch((error) => { warn(error); return null; });

    const dates = span(period.current, now);
    const onHome = home ? `requestPath in (${homePaths(home).map(quoted).join(',')})` : '';
    const visits = (by: string, filter = onHome) => query('visits', { by, filter, ...dates });
    try {
        const [trend, before, homeVisits, steps, sources, pages, devices, countries] = await Promise.all([
            visits(period.unit),
            period.previous ? optional(query('visits', { by: period.unit, filter: onHome, ...span(period.previous, now) })) : null,
            optional(visits(period.unit, onHome || "startswith(requestPath, '/listings/')")),
            optional(query('events', { by: 'eventName', filter: home ? `eventData/home eq ${quoted(home.id)}` : '', ...dates })),
            optional(visits('referrerHostname')),
            optional(visits('requestPath')),
            optional(visits('deviceType')),
            optional(visits('country')),
        ]);

        const byDate = (keys: string[], rows: Row[], field: 'visitors' | 'pageviews') =>
            spread(keys, rows, (row) => row.timestamp ?? '', (row) => row[field] ?? 0);
        const step = (name: Step) => sum((steps ?? []).filter((row) => row.eventName === STEP[name]).map((row) => row.visitors ?? 0));

        return {
            visitors: byDate(period.current, trend, 'visitors'),
            views: byDate(period.current, trend, 'pageviews'),
            before: period.previous && before && {
                visitors: byDate(period.previous, before, 'visitors'),
                views: byDate(period.previous, before, 'pageviews'),
            },
            homeVisitors: sum(byDate(period.current, homeVisits ?? [], 'visitors')),
            steps: steps && homeVisits && { dates: step('dates'), form: step('form'), sent: step('sent'), whatsapp: step('whatsapp') },
            sources: nameRows(sources ?? [], (row) => sourceName(row.referrerHostname)),
            pages: nameRows(pages ?? [], (row) => pageName(row.requestPath, homes)),
            devices: nameRows(devices ?? [], (row) => deviceName(row.deviceType)),
            countries: nameRows(countries ?? [], (row) => countryName(row.country)),
        };
    } catch (error) {
        warn(error);
        return null;
    }
}
