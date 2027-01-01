import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPeriod } from './traffic';
import { getTraffic } from './traffic.server';

const NOW = new Date('2027-03-02T10:00:00Z');
const period = buildPeriod('7', NOW);
const homes = [{ id: 'a'.repeat(24), title: "Gabe's House", slug: 'big-house', oldSlugs: [] }];

// Answers each question with the rows for what it's split by; 'fail' for an error.
// Questions about the period before end in "-before".
let answers: Record<string, object[] | 'fail'>;
const fetchMock = vi.fn(async (address: string) => {
    const { searchParams } = new URL(address);
    let key = searchParams.get('by')!;
    if (key === 'day' && searchParams.get('filter')?.startsWith('startswith')) key = 'homes';
    if (searchParams.get('since') === period.previous![0]) key += '-before';
    const rows = answers[key] ?? [];
    return rows === 'fail' ? { ok: false, status: 500 } : { ok: true, json: async () => ({ data: rows }) };
});
const asked = () => fetchMock.mock.calls.map(([address]) => new URL(address).searchParams);

beforeEach(() => {
    answers = {
        day: [{ timestamp: '2027-03-02T00:00:00.000Z', visitors: 10, pageviews: 30 }],
        'day-before': [{ timestamp: '2027-02-23T00:00:00.000Z', visitors: 4, pageviews: 8 }],
        homes: [{ timestamp: '2027-03-02T00:00:00.000Z', visitors: 6, pageviews: 7 }],
        eventName: [{ eventName: 'Chose dates', visitors: 3, count: 5 }, { eventName: 'Sent request', visitors: 1, count: 1 }],
        'homes-before': [{ visitors: 5 }],
        'eventName-before': [{ eventName: 'Chose dates', visitors: 2 }],
        'requestPath-before': [{ requestPath: '/listings/big-house', visitors: 9 }, { requestPath: '/faq', visitors: 7 }],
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
            stepsBefore: { dates: 2, form: 0, sent: 0, whatsapp: 0, home: 5 },
            sources: [], devices: [], browsers: [], countries: [],
            pages: [{ label: "Gabe's House", count: 6, before: 9 }, { label: 'FAQs', count: 0, before: 7 }],
        });
        expect(asked().every((params) => params.get('projectId') === 'prj_1')).toBe(true);
    });

    it('asks only about the home that was picked', async () => {
        await getTraffic(period, homes, homes[0], NOW);
        const filters = asked().map((params) => params.get('filter'));
        expect(filters.filter((filter) => filter === `requestPath in ('/listings/big-house','/listings/${homes[0].id}')`)).toHaveLength(14);
        expect(filters).toContain(`eventData/home eq '${homes[0].id}'`);
    });

    it('carries on without the smaller parts', async () => {
        Object.assign(answers, { 'day-before': 'fail', eventName: 'fail', requestPath: 'fail', 'requestPath-before': 'fail' });
        expect(await getTraffic(period, homes, null, NOW)).toMatchObject({ before: null, steps: null, pages: [], homeVisitors: 6 });
    });

    it('gives nothing when the main figures fail', async () => {
        answers.day = 'fail';
        expect(await getTraffic(period, homes, null, NOW)).toBeNull();
    });

    it("doesn't compare steps with days before they were counted", async () => {
        const early = new Date('2027-01-10T10:00:00Z');
        expect((await getTraffic(buildPeriod('7', early), homes, null, early))!.stepsBefore).toBeNull();
        expect(asked().filter((params) => params.get('by') === 'eventName')).toHaveLength(1);
    });
});
