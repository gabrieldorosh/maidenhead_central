import { isDemoMode } from './demo';
import { demoTraffic } from './demoTraffic';
import {
    AddressedHome, browserName, COUNTING_SINCE, countryName, deviceName, homePaths, nameRows, pageName, Period, sourceName, span, spread, sum, Traffic,
} from './traffic';
import { withBefore } from './trends';
import { Step, STEP } from './visitCounting';

// Visitor figures from Vercel Web Analytics.
// https://vercel.com/docs/analytics/web-analytics-api
const API = 'https://api.vercel.com/v1/query/web-analytics';

interface Row {
    timestamp?: string;
    requestPath?: string;
    referrerHostname?: string;
    deviceType?: string;
    browserName?: string;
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
    const datesBefore = period.previous && span(period.previous, now);
    const onHome = home ? `requestPath in (${homePaths(home).map(quoted).join(',')})` : '';
    const ofHome = home ? `eventData/home eq ${quoted(home.id)}` : '';
    const inHomes = onHome || "startswith(requestPath, '/listings/')";

    // Both periods, split by one thing. The period before is always optional.
    const both = (dataset: 'visits' | 'events', by: string, filter: string, compare = true) => Promise.all([
        optional(query(dataset, { by, filter, ...dates })),
        compare && datesBefore ? optional(query(dataset, { by, filter, ...datesBefore })) : null,
    ]);
    const named = async (by: string, name: (row: Row) => string | null) => {
        const [rows, before] = await both('visits', by, onHome);
        return withBefore(nameRows(rows ?? [], name), before && nameRows(before, name));
    };

    try {
        // Steps from before they were counted would look like a jump from nothing
        const stepsCounted = !!datesBefore && datesBefore.since >= COUNTING_SINCE;
        const [trend, before, homeVisits, events, sources, pages, devices, browsers, countries] = await Promise.all([
            query('visits', { by: period.unit, filter: onHome, ...dates }),
            datesBefore && optional(query('visits', { by: period.unit, filter: onHome, ...datesBefore })),
            both('visits', period.unit, inHomes),
            both('events', 'eventName', ofHome, stepsCounted),
            named('referrerHostname', (row) => sourceName(row.referrerHostname)),
            named('requestPath', (row) => pageName(row.requestPath, homes)),
            named('deviceType', (row) => deviceName(row.deviceType)),
            named('browserName', (row) => browserName(row.browserName)),
            named('country', (row) => countryName(row.country)),
        ]);

        const byDate = (keys: string[], rows: Row[], field: 'visitors' | 'pageviews') =>
            spread(keys, rows, (row) => row.timestamp ?? '', (row) => row[field] ?? 0);
        const stepsIn = (rows: Row[]) => {
            const step = (name: Step) => sum(rows.filter((row) => row.eventName === STEP[name]).map((row) => row.visitors ?? 0));
            return { dates: step('dates'), form: step('form'), sent: step('sent'), whatsapp: step('whatsapp') };
        };
        const [homeNow, homeBefore] = homeVisits.map((rows) => rows && sum(rows.map((row) => row.visitors ?? 0)));
        const [stepsNow, stepsBefore] = events.map((rows) => rows && stepsIn(rows));

        return {
            visitors: byDate(period.current, trend, 'visitors'),
            views: byDate(period.current, trend, 'pageviews'),
            before: period.previous && before && {
                visitors: byDate(period.previous, before, 'visitors'),
                views: byDate(period.previous, before, 'pageviews'),
            },
            homeVisitors: homeNow ?? 0,
            steps: homeNow === null ? null : stepsNow,
            stepsBefore: stepsBefore && homeBefore !== null ? { ...stepsBefore, home: homeBefore } : null,
            sources, pages, devices, browsers, countries,
        };
    } catch (error) {
        warn(error);
        return null;
    }
}
