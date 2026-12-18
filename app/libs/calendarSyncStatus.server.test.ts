import { beforeEach, describe, expect, it, vi } from 'vitest';

const { update } = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('./prismadb', () => ({ default: { listing: { update } } }));
vi.mock('resend', () => ({ Resend: class { emails = { send: vi.fn() }; } }));

import { recordSyncFailure, recordSyncSuccess, syncErrorText } from './calendarSyncStatus.server';

describe('syncErrorText', () => {
    it('drops the wrapper, feed URLs and tokens', () => {
        expect(syncErrorText(new Error('Calendar sync failed: getaddrinfo ENOTFOUND for https://www.airbnb.co.uk/calendar/ical/1.ics?s=SECRET')))
            .toBe('getaddrinfo ENOTFOUND for [feed URL]');
        expect(syncErrorText(new Error('bad ?token=abc123'))).not.toContain('abc123');
    });

    it('is never empty and never long', () => {
        expect(syncErrorText(new Error(''))).toBe('Error');
        expect(syncErrorText('x'.repeat(1000))).toHaveLength(300);
    });
});

describe('recording outcomes', () => {
    beforeEach(() => { update.mockClear(); update.mockImplementation(async () => ({})); });

    it('saves the time and summary and clears any error on success', async () => {
        const now = new Date('2027-01-10T06:00:00Z');
        await recordSyncSuccess('L1', { created: 1, updated: 2, deleted: 3 }, now);
        expect(update).toHaveBeenCalledWith({
            where: { id: 'L1' },
            data: { lastIcsSyncAt: now, lastIcsSyncSummary: '1 new, 2 changed, 3 removed', lastIcsSyncError: null, lastIcsSyncErrorAt: null },
        });
    });

    it('saves the error on failure but keeps the last good sync time', async () => {
        const now = new Date('2027-01-10T06:00:00Z');
        await recordSyncFailure('L1', new Error('Response is not an iCalendar feed'), now);
        expect(update.mock.calls[0][0].data).toEqual({ lastIcsSyncError: 'Response is not an iCalendar feed', lastIcsSyncErrorAt: now });
    });

    it('never throws if saving the failure fails', async () => {
        update.mockImplementation(async () => { throw new Error('db down'); });
        await expect(recordSyncFailure('L1', new Error('x'))).resolves.toBeUndefined();
    });
});
