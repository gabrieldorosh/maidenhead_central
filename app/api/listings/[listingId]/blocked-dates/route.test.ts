import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    listingUpdate: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
}));

vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => {
    const tx = {
        listing: { update: mocks.listingUpdate },
        reservation: { findFirst: mocks.findFirst, create: mocks.create },
    };
    return {
        default: {
            ...tx,
            reservation: { ...tx.reservation, findMany: mocks.findMany },
            $transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
        },
    };
});

import { notSyncedReservationWhere } from '@/app/libs/reservationSource';
import { GET, POST } from './route';

const LISTING = 'b'.repeat(24);
const ctx = (listingId = LISTING) => ({ params: Promise.resolve({ listingId }) });
const post = (body: unknown, listingId?: string) =>
    POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }), ctx(listingId));

const admin = { id: 'admin2', isAdmin: true };

describe('POST /api/listings/[id]/blocked-dates', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.getCurrentUser.mockResolvedValue(admin);
        mocks.listingUpdate.mockResolvedValue({ id: LISTING, userId: 'owner' });
        mocks.findFirst.mockResolvedValue(null);
        mocks.create.mockImplementation(({ data }) => ({ id: 'r1', ...data }));
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockResolvedValue({ id: 'u1', isAdmin: false });
        expect((await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' })).status).toBe(403);
        mocks.getCurrentUser.mockResolvedValue(null);
        expect((await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' })).status).toBe(401);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('blocks dates under the listing owner, after taking the listing lock', async () => {
        const res = await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03', note: 'Boiler' });
        expect(res.status).toBe(201);
        expect(mocks.listingUpdate.mock.calls[0][0]).toMatchObject({ where: { id: LISTING }, data: { bookingLockedAt: expect.any(Date) } });
        expect(mocks.create.mock.calls[0][0].data).toEqual({
            userId: 'owner',
            listingId: LISTING,
            startDate: new Date('2027-02-01T00:00:00Z'),
            endDate: new Date('2027-02-03T00:00:00Z'),
            totalPrice: 0,
            source: 'blocked',
            guestName: null,
            note: 'Boiler',
            websiteOnly: false,
        });
    });

    it('can block dates on this website only', async () => {
        await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03', websiteOnly: true });
        expect(mocks.create.mock.calls[0][0].data).toMatchObject({ source: 'blocked', websiteOnly: true });
        // It may cover dates taken on Airbnb, but not bookings made here
        expect(mocks.findFirst.mock.calls[0][0].where).toMatchObject(notSyncedReservationWhere);
        await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' });
        expect(mocks.findFirst.mock.calls[1][0].where).not.toHaveProperty('OR');
    });

    it('never keeps a booking from Airbnb', async () => {
        await post({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-03', guestName: 'Sam', websiteOnly: true });
        expect(mocks.create.mock.calls[0][0].data).toMatchObject({ source: 'manual', websiteOnly: false });
    });

    it('adds a manual booking with guest and price', async () => {
        await post({ kind: 'manual', startDate: '2027-02-01', endDate: '2027-02-03', guestName: 'Sam', totalPrice: 300 });
        expect(mocks.create.mock.calls[0][0].data).toMatchObject({ source: 'manual', guestName: 'Sam', totalPrice: 300 });
    });

    it('refuses dates that overlap another reservation', async () => {
        mocks.findFirst.mockResolvedValue({ id: 'other' });
        const res = await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' });
        expect(res.status).toBe(409);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('returns 400 for invalid input and 404 for a bad or missing listing', async () => {
        expect((await post({ kind: 'blocked', startDate: '2027-02-03', endDate: '2027-02-01' })).status).toBe(400);
        expect((await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' }, 'nope')).status).toBe(404);
        mocks.listingUpdate.mockRejectedValue(Object.assign(new Error('missing'), { code: 'P2025' }));
        expect((await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' })).status).toBe(404);
    });

    it('turns a write conflict into a retryable 409', async () => {
        mocks.listingUpdate.mockRejectedValue(Object.assign(new Error('conflict'), { code: 'P2034' }));
        expect((await post({ kind: 'blocked', startDate: '2027-02-01', endDate: '2027-02-03' })).status).toBe(409);
    });
});

describe('GET /api/listings/[id]/blocked-dates', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockReset());
        mocks.findMany.mockResolvedValue([]);
    });

    it('lists only hand-added entries, for admins', async () => {
        mocks.getCurrentUser.mockResolvedValue(admin);
        const res = await GET(new Request('http://x'), ctx());
        expect(res.status).toBe(200);
        expect(mocks.findMany.mock.calls[0][0].where).toMatchObject({ listingId: LISTING, source: { in: ['manual', 'blocked'] } });

        mocks.getCurrentUser.mockResolvedValue({ id: 'u1' });
        expect((await GET(new Request('http://x'), ctx())).status).toBe(403);
    });
});
