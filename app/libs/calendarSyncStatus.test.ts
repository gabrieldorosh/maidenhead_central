import { describe, expect, it } from 'vitest';

import { describeSyncStatus, summariseSync } from './calendarSyncStatus';

const now = new Date('2027-01-10T12:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
const URL = 'https://www.airbnb.co.uk/calendar/ical/1.ics?s=x';

describe('summariseSync', () => {
    it('reads as a short sentence', () => {
        expect(summariseSync({ created: 2, updated: 1, deleted: 0 })).toBe('2 new, 1 changed, 0 removed');
    });
});

describe('describeSyncStatus', () => {
    it('says when no calendar is connected', () => {
        expect(describeSyncStatus({ icsUrl: null }, now).tone).toBe('off');
    });

    it('says when a feed has never synced', () => {
        expect(describeSyncStatus({ icsUrl: URL }, now).tone).toBe('never');
    });

    it('shows the last good sync and what it did', () => {
        const status = describeSyncStatus({ icsUrl: URL, lastIcsSyncAt: '2027-01-10T06:00:00Z', lastIcsSyncSummary: '1 new, 0 changed, 0 removed' }, now);
        expect(status.tone).toBe('ok');
        expect(status.detail).toBe('Last synced 10 Jan, 06:00 (1 new, 0 changed, 0 removed).');
    });

    it('uses UK time (BST in summer)', () => {
        const summer = new Date('2027-07-10T12:00:00Z');
        expect(describeSyncStatus({ icsUrl: URL, lastIcsSyncAt: '2027-07-10T06:00:00Z' }, summer).detail).toContain('07:00');
    });

    it('flags a sync that is overdue', () => {
        expect(describeSyncStatus({ icsUrl: URL, lastIcsSyncAt: hoursAgo(37) }, now).tone).toBe('stale');
        expect(describeSyncStatus({ icsUrl: URL, lastIcsSyncAt: hoursAgo(35) }, now).tone).toBe('ok');
    });

    it('shows the latest failure, with the last good sync', () => {
        const status = describeSyncStatus({
            icsUrl: URL,
            lastIcsSyncAt: '2027-01-09T06:00:00Z',
            lastIcsSyncError: 'Request failed with status code 404',
            lastIcsSyncErrorAt: '2027-01-10T06:00:00Z',
        }, now);
        expect(status.tone).toBe('error');
        expect(status.label).toBe('Calendar sync failing');
        expect(status.detail).toBe('The last sync failed on 10 Jan, 06:00: Request failed with status code 404. Last good sync 9 Jan, 06:00.');
    });

    it('says when a failing feed has never synced', () => {
        expect(describeSyncStatus({ icsUrl: URL, lastIcsSyncError: 'Timeout', lastIcsSyncErrorAt: hoursAgo(1) }, now).detail)
            .toMatch(/It has never synced\.$/);
    });

    it('ignores an old error once a later sync worked', () => {
        expect(describeSyncStatus({
            icsUrl: URL,
            lastIcsSyncAt: hoursAgo(1),
            lastIcsSyncError: 'old',
            lastIcsSyncErrorAt: hoursAgo(5),
        }, now).tone).toBe('ok');
    });
});
