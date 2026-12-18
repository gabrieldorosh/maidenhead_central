import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), findFirst: vi.fn(), deleteMany: vi.fn(), del: vi.fn(), transaction: vi.fn() }));
vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/calendarSync', async () => {
    const { syncedReservationWhere } = await import('@/app/libs/reservationSource');
    return { feedReservationWhere: (listingId: string, feedId: string) => ({ listingId, AND: [syncedReservationWhere, { feedId }] }) };
});
vi.mock('@/app/libs/prismadb', () => ({
    default: {
        listingCalendarFeed: { findFirst: mocks.findFirst, delete: mocks.del },
        reservation: { deleteMany: mocks.deleteMany },
        $transaction: mocks.transaction,
    },
}));

import { DELETE } from './route';

const L = 'a'.repeat(24);
const F = 'b'.repeat(24);
const call = () => DELETE(new Request('http://x'), { params: Promise.resolve({ listingId: L, feedId: F }) });

describe('DELETE /api/listings/[id]/calendar-feeds/[feedId]', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'a', isAdmin: true }));
        mocks.findFirst.mockImplementation(async () => ({ id: F }));
        mocks.deleteMany.mockImplementation((args) => ({ op: 'deleteMany', args }));
        mocks.del.mockImplementation((args) => ({ op: 'delete', args }));
        mocks.transaction.mockImplementation(async () => [{ count: 3 }, {}]);
    });

    it("removes the feed and only that feed's imported reservations, together", async () => {
        const res = await call();
        expect(await res.json()).toEqual({ deleted: true, reservationsRemoved: 3 });
        const [ops] = mocks.transaction.mock.calls[0];
        expect(ops.map((o: { op: string }) => o.op)).toEqual(['deleteMany', 'delete']);
        expect(mocks.deleteMany.mock.calls[0][0].where.AND).toContainEqual({ feedId: F });
    });

    it('404s for a feed on another listing', async () => {
        mocks.findFirst.mockImplementation(async () => null);
        expect((await call()).status).toBe(404);
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'u' }));
        expect((await call()).status).toBe(403);
    });
});
