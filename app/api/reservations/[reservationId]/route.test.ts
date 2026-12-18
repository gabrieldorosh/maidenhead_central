import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    findFirst: vi.fn(),
    deleteMany: vi.fn(),
}));

vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => ({
    default: {
        bookingRequest: { findFirst: mocks.findFirst },
        reservation: { deleteMany: mocks.deleteMany },
    },
}));

import { DELETE } from './route';

const ID = 'a'.repeat(24);
const call = (id = ID) => DELETE(new Request('http://x'), { params: Promise.resolve({ reservationId: id }) });

describe('DELETE /api/reservations/[id]', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.findFirst.mockResolvedValue(null);
        mocks.deleteMany.mockResolvedValue({ count: 1 });
    });

    it('lets an admin cancel a reservation on any listing', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'admin2', isAdmin: true });
        const res = await call();
        expect(res.status).toBe(200);
        expect(mocks.deleteMany.mock.calls[0][0].where).toEqual({
            id: ID,
            OR: [{ userId: 'admin2' }, { listing: {} }],
        });
    });

    it('limits other users to their own bookings and listings', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'u1', isAdmin: false });
        await call();
        expect(mocks.deleteMany.mock.calls[0][0].where.OR).toEqual([
            { userId: 'u1' },
            { listing: { userId: 'u1' } },
        ]);
    });

    it('404s when nothing matched', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'u1' });
        mocks.deleteMany.mockResolvedValue({ count: 0 });
        expect((await call()).status).toBe(404);
    });

    it('refuses bookings that came from a booking request', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'admin2', isAdmin: true });
        mocks.findFirst.mockResolvedValue({ id: 'r1' });
        expect((await call()).status).toBe(409);
        expect(mocks.deleteMany).not.toHaveBeenCalled();
    });
});
