import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), deleteMany: vi.fn() }));
vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => ({ default: { reservation: { deleteMany: mocks.deleteMany } } }));

import { DELETE } from './route';

const L = 'b'.repeat(24);
const R = 'c'.repeat(24);
const call = (reservationId = R) =>
    DELETE(new Request('http://x'), { params: Promise.resolve({ listingId: L, reservationId }) });

describe('DELETE /api/listings/[id]/blocked-dates/[reservationId]', () => {
    beforeEach(() => {
        mocks.getCurrentUser.mockReset().mockResolvedValue({ id: 'a', isAdmin: true });
        mocks.deleteMany.mockReset().mockResolvedValue({ count: 1 });
    });

    it('only deletes manual bookings and blocks on that listing', async () => {
        expect((await call()).status).toBe(200);
        expect(mocks.deleteMany.mock.calls[0][0].where).toEqual({ id: R, listingId: L, source: { in: ['manual', 'blocked'] } });
    });

    it('404s for website or Airbnb reservations (nothing matched)', async () => {
        mocks.deleteMany.mockResolvedValue({ count: 0 });
        expect((await call()).status).toBe(404);
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'u', isAdmin: false });
        expect((await call()).status).toBe(403);
        expect(mocks.deleteMany).not.toHaveBeenCalled();
    });
});
