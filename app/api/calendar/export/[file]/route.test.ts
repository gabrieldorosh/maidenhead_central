import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), findMany: vi.fn() }));

vi.mock('@/app/libs/prismadb', () => ({
    default: { listing: { findFirst: mocks.findFirst }, reservation: { findMany: mocks.findMany } },
}));

import { GET } from './route';

const get = () => GET(new Request('http://x'), { params: Promise.resolve({ file: `${'a'.repeat(64)}.ics` }) });
const stay = (id: string, extra = {}) => ({
    id, startDate: new Date('2027-02-01T00:00:00Z'), endDate: new Date('2027-02-03T00:00:00Z'), ...extra,
});

describe('GET /api/calendar/export/[file]', () => {
    beforeEach(() => mocks.findFirst.mockResolvedValue({ id: 'l1', title: 'High Town Road' }));

    it('leaves out dates blocked on this website only', async () => {
        mocks.findMany.mockResolvedValue([
            stay('old'), stay('unset', { websiteOnly: null }), stay('shared', { websiteOnly: false }), stay('here', { websiteOnly: true }),
        ]);
        const feed = await (await get()).text();
        expect(feed.match(/^UID:\w+/gm)).toEqual(['UID:old', 'UID:unset', 'UID:shared']);
    });
});
