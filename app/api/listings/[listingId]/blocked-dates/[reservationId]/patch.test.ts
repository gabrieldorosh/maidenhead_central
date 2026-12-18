import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    listingUpdate: vi.fn(),
}));
vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => {
    const tx = {
        reservation: { findFirst: mocks.findFirst, update: mocks.update },
        listing: { update: mocks.listingUpdate },
    };
    return { default: { $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) } };
});

import { PATCH } from './route';

const L = 'b'.repeat(24);
const R = 'c'.repeat(24);
const call = (body: unknown) =>
    PATCH(new Request('http://x', { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ listingId: L, reservationId: R }) });

const blocked = { kind: 'blocked', startDate: '2027-03-01', endDate: '2027-03-04', note: 'Boiler' };

describe('PATCH /api/listings/[id]/blocked-dates/[reservationId]', () => {
    beforeEach(() => {
        mocks.getCurrentUser.mockReset().mockResolvedValue({ id: 'a', isAdmin: true });
        mocks.findFirst.mockReset();
        mocks.update.mockReset().mockImplementation(async ({ data }) => ({ id: R, ...data }));
        mocks.listingUpdate.mockReset().mockResolvedValue({ id: L });
    });

    it('changes the dates when nothing else overlaps, ignoring the entry itself', async () => {
        mocks.findFirst.mockResolvedValueOnce({ id: R }).mockResolvedValueOnce(null);
        const res = await call(blocked);
        expect(res.status).toBe(200);
        expect(mocks.findFirst.mock.calls[0][0].where).toEqual({ id: R, listingId: L, source: { in: ['manual', 'blocked'] } });
        expect(mocks.findFirst.mock.calls[1][0].where.NOT).toEqual({ id: R });
        expect(mocks.update.mock.calls[0][0].data).toMatchObject({ source: 'blocked', note: 'Boiler', startDate: new Date('2027-03-01T00:00:00Z') });
    });

    it('refuses dates that clash with another booking', async () => {
        mocks.findFirst.mockResolvedValueOnce({ id: R }).mockResolvedValueOnce({ id: 'other' });
        expect((await call(blocked)).status).toBe(409);
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('404s for website or Airbnb reservations', async () => {
        mocks.findFirst.mockResolvedValueOnce(null);
        expect((await call(blocked)).status).toBe(404);
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it('checks the details', async () => {
        expect((await call({ ...blocked, endDate: '2027-02-01' })).status).toBe(400);
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'u', isAdmin: false });
        expect((await call(blocked)).status).toBe(403);
    });
});
