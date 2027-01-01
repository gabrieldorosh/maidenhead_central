import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPeriod } from './traffic';
import { getTraffic } from './traffic.server';

const NOW = new Date('2027-03-02T10:00:00Z');
const period = buildPeriod('7', NOW);
const homes = [{ id: 'a'.repeat(24), title: "Gabe's House", slug: 'big-house', oldSlugs: [] }];

// Answers each question with the rows for what it's split by; 'fail' for an error
let answers: Record<string, object[] | 'fail'>;
const fetchMock = vi.fn(async (address: string) => {
    const { pathname, searchParams } = new URL(address);
    let key = searchParams.get('by')!;
    if (pathname.includes('/events/')) key = 'events';
    else if (key === 'day' && searchParams.get('since') === period.previous![0]) key = 'before';
    else if (key === 'day' && searchParams.get('filter')?.startsWith('startswith')) key = 'homes';
    const rows = answers[key] ?? [];
    return rows === 'fail' ? { ok: false, status: 500 } : { ok: true, json: async () => ({ data: rows }) };
});
const asked = () => fetchMock.mock.calls.map(([address]) => new URL(address).searchParams);

beforeEach(() => {
    answers = {
        day: [{ timestamp: '2027-03-02T00:00:00.000Z', visitors: 10, pageviews: 30 }],
        before: [{ timestamp: '2027-02-23T00:00:00.000Z', visitors: 4, pageviews: 8 }],
        homes: [{ timestamp: '2027-03-02T00:00:00.000Z', visitors: 6, pageviews: 7 }],
        events: [{ eventName: 'Chose dates', visitors: 3, count: 5 }, { eventName: 'Sent request', visitors: 1, count: 1 }],
        requestPath: [{ requestPath: '/listings/big-house', visitors: 6 }, { requestPath: '/bookings', visitors: 2 }],
    };
    vi.stubEnv('VERCEL_ANALYTICS_TOKEN', 'token');
    vi.stubEnv('VERCEL_ANALYTICS_PROJECT_ID', 'prj_1');
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    fetchMock.mockClear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('getTraffic', () => {
    it('does nothing until it is set up', async () => {
        vi.stubEnv('VERCEL_ANALYTICS_TOKEN', '');
        expect(await getTraffic(period, homes, null, NOW)).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('puts the figures together', async () => {
        expect(await getTraffic(period, homes, null, NOW)).toEqual({
            visitors: [0, 0, 0, 0, 0, 0, 10],
            views: [0, 0, 0, 0, 0, 0, 30],
            before: { visitors: [0, 0, 0, 0, 0, 0, 4], views: [0, 0, 0, 0, 0, 0, 8] },
            homeVisitors: 6,
            steps: { dates: 3, form: 0, sent: 1, whatsapp: 0 },
            sources: [], devices: [], countries: [],
            pages: [{ label: "Gabe's House", visitors: 6 }],
        });
        expect(asked().every((params) => params.get('projectId') === 'prj_1')).toBe(true);
    });

    it('asks only about the home that was picked', async () => {
        await getTraffic(period, homes, homes[0], NOW);
        const filters = asked().map((params) => params.get('filter'));
        expect(filters.filter((filter) => filter === `requestPath in ('/listings/big-house','/listings/${homes[0].id}')`)).toHaveLength(7);
        expect(filters).toContain(`eventData/home eq '${homes[0].id}'`);
    });

    it('carries on without the smaller parts', async () => {
        Object.assign(answers, { before: 'fail', events: 'fail', requestPath: 'fail' });
        expect(await getTraffic(period, homes, null, NOW)).toMatchObject({ before: null, steps: null, pages: [], homeVisitors: 6 });
    });

    it('gives nothing when the main figures fail', async () => {
        answers.day = 'fail';
        expect(await getTraffic(period, homes, null, NOW)).toBeNull();
    });
});
