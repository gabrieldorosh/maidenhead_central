/* eslint-disable @typescript-eslint/no-explicit-any -- deliberately passing bad input */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock('@/app/libs/prismadb', () => ({ default: { listing: { findMany } } }));

import getListings from './getListings';

const stored = {
    id: 'l1',
    title: 'Stonefield Park',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    lastIcsSyncAt: null,
    icsUrl: 'https://www.airbnb.co.uk/calendar/ical/1.ics?s=secret',
    icalExportToken: 'a'.repeat(64),
    visibility: 'published',
};

describe('getListings privacy and visibility', () => {
    beforeEach(() => {
        findMany.mockReset();
        findMany.mockResolvedValue([stored]);
    });

    it('never returns secrets by default (public pages)', async () => {
        const [listing] = await getListings({});
        expect(listing.icsUrl).toBeNull();
        expect(listing.icalExportToken).toBeNull();
        expect(JSON.stringify(listing)).not.toContain('secret');
    });

    it('cannot be tricked into returning secrets through search params', async () => {
        // The homepage passes URL search params straight in
        const params = { includePrivate: 'true', includeHidden: 'true' } as any;
        const [listing] = await getListings(params);
        expect(listing.icsUrl).toBeNull();
        expect(findMany.mock.calls[0][0].where.OR).toBeDefined();
    });

    it('returns secrets only when an admin page asks', async () => {
        const [listing] = await getListings({}, { includePrivate: true });
        expect(listing.icsUrl).toBe(stored.icsUrl);
        expect(listing.icalExportToken).toBe(stored.icalExportToken);
    });

    it('filters to public listings unless includeHidden is set', async () => {
        await getListings({});
        expect(findMany.mock.calls[0][0].where.OR).toBeDefined();

        await getListings({}, { includeHidden: true });
        expect(findMany.mock.calls[1][0].where.OR).toBeUndefined();
    });
});
