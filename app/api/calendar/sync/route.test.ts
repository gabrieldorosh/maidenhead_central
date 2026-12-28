import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    getCurrentUser: vi.fn(),
    findUnique: vi.fn(),
    calendarSync: vi.fn(),
    recordSyncSuccess: vi.fn(),
    recordSyncFailure: vi.fn(),
}));

vi.mock('@/app/actions/getCurrentUser', () => ({ default: mocks.getCurrentUser }));
vi.mock('@/app/libs/prismadb', () => ({ default: { listing: { findUnique: mocks.findUnique } } }));
vi.mock('@/app/libs/calendarSync', () => ({ default: mocks.calendarSync }));
vi.mock('@/app/libs/calendarSyncStatus.server', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    recordSyncSuccess: mocks.recordSyncSuccess,
    recordSyncFailure: mocks.recordSyncFailure,
}));
vi.mock('resend', () => ({ Resend: class { emails = { send: vi.fn() }; } }));

import { POST } from './route';

const call = (body: unknown) => POST(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }));
const URL = 'https://www.airbnb.co.uk/calendar/ical/1.ics?s=SECRET';

describe('POST /api/calendar/sync', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'a', isAdmin: true }));
        mocks.findUnique.mockImplementation(async () => ({ title: 'Stonefield Park', icsUrl: URL }));
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('records what a successful sync did', async () => {
        mocks.calendarSync.mockImplementation(async () => ({ success: true, created: 2, updated: 0, deleted: 1 }));
        const res = await call({ listingId: 'aaaaaaaaaaaaaaaaaaaaaaaa' });
        expect(res.status).toBe(200);
        expect(mocks.recordSyncSuccess).toHaveBeenCalledWith('aaaaaaaaaaaaaaaaaaaaaaaa', expect.objectContaining({ created: 2, deleted: 1 }));
        expect(mocks.recordSyncFailure).not.toHaveBeenCalled();
    });

    it('records a failure and returns a readable error without the feed URL', async () => {
        mocks.calendarSync.mockImplementation(async () => { throw new Error(`Calendar sync failed: timeout fetching ${URL}`); });
        const res = await call({ listingId: 'aaaaaaaaaaaaaaaaaaaaaaaa' });
        expect(res.status).toBe(502);
        const body = await res.json();
        expect(body.error).toBe('timeout fetching [feed URL]');
        expect(JSON.stringify(body)).not.toContain('SECRET');
        expect(mocks.recordSyncFailure).toHaveBeenCalledWith('aaaaaaaaaaaaaaaaaaaaaaaa', expect.any(Error));
        expect(mocks.recordSyncSuccess).not.toHaveBeenCalled();
    });

    it('is for admins only', async () => {
        mocks.getCurrentUser.mockImplementation(async () => ({ id: 'u', isAdmin: false }));
        expect((await call({ listingId: 'aaaaaaaaaaaaaaaaaaaaaaaa' })).status).toBe(403);
        expect(mocks.calendarSync).not.toHaveBeenCalled();
    });
});
