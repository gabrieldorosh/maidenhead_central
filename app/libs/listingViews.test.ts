import { afterEach, describe, expect, it, vi } from 'vitest';

import { getListingViews, viewsByHome } from './listingViews';

const listings = [
    { id: 'a'.repeat(24), title: 'Stonefield Park', slug: null, oldSlugs: ['stonefield'] },
    { id: 'b'.repeat(24), title: 'Edith Road', slug: 'big-house', oldSlugs: [] },
];
const [stonefield, edith] = listings.map((l) => l.id);

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('viewsByHome', () => {
    it('adds up every address of a home, and nothing else', () => {
        expect(viewsByHome([
            { requestPath: '/listings/stonefield-park', pageviews: 40 },
            { requestPath: '/listings/stonefield', pageviews: 5 },
            { requestPath: `/listings/${stonefield}`, pageviews: 3 },
            { requestPath: `/listings/${stonefield}/manage`, pageviews: 100 },
            { requestPath: '/listings/gone', pageviews: 7 },
            { requestPath: 'Others', pageviews: 9 },
        ], listings)).toEqual({ [stonefield]: 48, [edith]: 0 });
    });
});

describe('getListingViews', () => {
    const setUp = (response: unknown) => {
        vi.stubEnv('VERCEL_ANALYTICS_TOKEN', 'token');
        vi.stubEnv('VERCEL_ANALYTICS_PROJECT_ID', 'prj_1');
        const fetchMock = vi.fn().mockResolvedValue(response);
        vi.stubGlobal('fetch', fetchMock);
        return fetchMock;
    };

    it('does nothing until it is set up', async () => {
        const fetchMock = setUp({});
        vi.stubEnv('VERCEL_ANALYTICS_TOKEN', '');
        expect(await getListingViews(listings)).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('asks Vercel for the last 30 days', async () => {
        const fetchMock = setUp({ ok: true, json: async () => ({ data: [{ requestPath: '/listings/big-house', pageviews: 12, visitors: 9 }] }) });
        expect(await getListingViews(listings, new Date('2027-03-30T10:00:00Z'))).toEqual({ [stonefield]: 0, [edith]: 12 });
        const { searchParams } = new URL(fetchMock.mock.calls[0][0]);
        expect(searchParams.get('since')).toBe('2027-03-01');
        expect(searchParams.get('until')).toBe('2027-03-30');
        expect(searchParams.get('by')).toBe('requestPath');
    });

    it('is null when Vercel refuses', async () => {
        setUp({ ok: false, status: 403 });
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(await getListingViews(listings)).toBeNull();
    });
});
