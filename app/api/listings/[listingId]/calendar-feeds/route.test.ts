import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getCurrentUser: vi.fn(), findUnique: vi.fn(), create: vi.fn(), findMany: vi.fn() }));
vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => ({
    default: {
        listing: { findUnique: mocks.findUnique },
        listingCalendarFeed: { create: mocks.create, findMany: mocks.findMany },
    },
}));

import { GET, POST } from './route';

const L = 'a'.repeat(24);
const BOOKING = 'https://admin.booking.com/hotel/ical.html?t=SECRET';
const ctx = { params: Promise.resolve({ listingId: L }) };
const post = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }), ctx);
const row = { id: 'f1', name: 'Booking.com', url: BOOKING, lastSyncAt: null, lastSyncSummary: null, lastSyncError: null, lastSyncErrorAt: null };

describe('/api/listings/[id]/calendar-feeds', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'a', isAdmin: true }));
        mocks.findUnique.mockImplementation(async () => ({ id: L, icsUrl: null, calendarFeeds: [] }));
        mocks.create.mockImplementation(async () => row);
        mocks.findMany.mockImplementation(async () => [row]);
    });

    it('connects a feed and never returns its URL', async () => {
        const res = await post({ name: 'Booking.com', url: BOOKING });
        expect(res.status).toBe(201);
        expect(mocks.create.mock.calls[0][0].data).toEqual({ listingId: L, name: 'Booking.com', url: BOOKING });
        const text = await res.text();
        expect(text).not.toContain('SECRET');
        expect(JSON.parse(text)).toMatchObject({ id: 'f1', host: 'admin.booking.com' });
    });

    it('lists feeds without URLs', async () => {
        const res = await GET(new Request('http://x'), ctx);
        expect(await res.text()).not.toContain('SECRET');
    });

    it('rejects invalid or duplicate feeds', async () => {
        expect((await post({ name: 'X', url: 'https://evil.example/x.ics' })).status).toBe(400);
        mocks.findUnique.mockImplementation(async () => ({ id: L, icsUrl: null, calendarFeeds: [{ url: BOOKING }] }));
        expect((await post({ name: 'Again', url: BOOKING })).status).toBe(400);
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'u', isAdmin: false }));
        expect((await post({ name: 'Booking.com', url: BOOKING })).status).toBe(403);
        expect((await GET(new Request('http://x'), ctx)).status).toBe(403);
    });
});
