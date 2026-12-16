import * as ical from 'node-ical';
import { describe, expect, it } from 'vitest';

import { buildIcalFeed, generateExportToken, isWellFormedExportToken } from './icalExport';

const listing = { id: 'listing1', title: 'Stonefield Park' };
const now = new Date('2026-12-16T23:00:00.000Z');

function parse(feed: string) {
    return Object.values(ical.sync.parseICS(feed)).filter((e) => e?.type === 'VEVENT') as ical.VEvent[];
}

// node-ical builds all-day dates at local midnight; read them back as Y-M-D
const ymd = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

describe('export tokens', () => {
    it('are 64 hex characters and unique', () => {
        const tokens = new Set(Array.from({ length: 50 }, generateExportToken));
        expect(tokens.size).toBe(50);
        for (const token of tokens) expect(isWellFormedExportToken(token)).toBe(true);
    });

    it.each(['', 'abc', 'g'.repeat(64), 'A'.repeat(64), 'a'.repeat(63), 'a'.repeat(65), `${'a'.repeat(60)}.ics`])(
        'rejects malformed token %s',
        (token) => {
            expect(isWellFormedExportToken(token)).toBe(false);
        }
    );
});

describe('buildIcalFeed', () => {
    it('produces a valid empty calendar', () => {
        const feed = buildIcalFeed(listing, [], now);
        expect(feed.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
        expect(feed.endsWith('END:VCALENDAR\r\n')).toBe(true);
        expect(parse(feed)).toHaveLength(0);
    });

    it('uses CRLF line endings throughout', () => {
        const feed = buildIcalFeed(listing, [
            { id: 'r1', startDate: new Date('2027-01-10T00:00:00Z'), endDate: new Date('2027-01-12T00:00:00Z') },
        ], now);
        expect(feed.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    });

    it('writes all-day events with UK calendar dates (winter and summer)', () => {
        const feed = buildIcalFeed(listing, [
            // Booked in the browser during BST: local midnight is 23:00Z the day before
            { id: 'summer', startDate: new Date('2027-07-19T23:00:00.000Z'), endDate: new Date('2027-07-21T23:00:00.000Z') },
            { id: 'winter', startDate: new Date('2027-12-20T00:00:00.000Z'), endDate: new Date('2027-12-23T00:00:00.000Z') },
            // Imported reservations are stored at UTC midnight
            { id: 'utc', startDate: new Date('2027-08-01T00:00:00.000Z'), endDate: new Date('2027-08-03T00:00:00.000Z') },
        ], now);

        expect(feed).toContain('DTSTART;VALUE=DATE:20270720');
        expect(feed).toContain('DTEND;VALUE=DATE:20270722');

        const events = Object.fromEntries(parse(feed).map((e) => [e.uid, e]));
        expect(ymd(events['summer-listing1@maidenhead-central'].start)).toBe('2027-07-20');
        expect(ymd(events['summer-listing1@maidenhead-central'].end)).toBe('2027-07-22');
        expect(ymd(events['winter-listing1@maidenhead-central'].start)).toBe('2027-12-20');
        expect(ymd(events['winter-listing1@maidenhead-central'].end)).toBe('2027-12-23');
        expect(ymd(events['utc-listing1@maidenhead-central'].start)).toBe('2027-08-01');
        expect(ymd(events['utc-listing1@maidenhead-central'].end)).toBe('2027-08-03');
        for (const event of Object.values(events)) expect(event.datetype).toBe('date');
    });

    it('never produces an event that ends on or before its start', () => {
        const sameDay = new Date('2027-03-05T00:00:00Z');
        const feed = buildIcalFeed(listing, [{ id: 'r1', startDate: sameDay, endDate: sameDay }], now);
        expect(feed).toContain('DTSTART;VALUE=DATE:20270305');
        expect(feed).toContain('DTEND;VALUE=DATE:20270306');
    });

    it('contains no guest details', () => {
        const feed = buildIcalFeed(listing, [
            { id: 'r1', startDate: new Date('2027-01-10T00:00:00Z'), endDate: new Date('2027-01-12T00:00:00Z') },
        ], now);
        const [event] = parse(feed);
        expect(event.summary).toBe('Reserved');
        expect(feed).not.toMatch(/DESCRIPTION|ATTENDEE|ORGANIZER|@example/);
        expect(feed).toContain('DTSTAMP:20261216T230000Z');
    });

    it('round-trips through the parser used by calendar sync', () => {
        const reservations = Array.from({ length: 5 }, (_, i) => ({
            id: `r${i}`,
            startDate: new Date(Date.UTC(2027, 0, 1 + i * 3)),
            endDate: new Date(Date.UTC(2027, 0, 3 + i * 3)),
        }));
        const events = parse(buildIcalFeed(listing, reservations, now));
        expect(events.map((e) => e.uid).sort()).toEqual(reservations.map((r) => `${r.id}-listing1@maidenhead-central`).sort());
    });
});
