import * as ical from 'node-ical';
import { describe, expect, it } from 'vitest';

import {
    dropEchoes,
    ExistingSyncedReservation,
    extractFeedEvents,
    FeedEvent,
    isAirbnbBlock,
    planSync,
    toReservationDate,
} from './calendarSyncPlan';

const utc = (d: string) => new Date(`${d}T00:00:00.000Z`);

function feed(...events: string[]) {
    return ical.sync.parseICS(
        ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:test', ...events, 'END:VCALENDAR'].join('\r\n')
    );
}

function vevent(uid: string | null, start: string, end: string, extra: string[] = []) {
    return [
        'BEGIN:VEVENT',
        ...(uid === null ? [] : [`UID:${uid}`]),
        `DTSTART;VALUE=DATE:${start}`,
        `DTEND;VALUE=DATE:${end}`,
        'SUMMARY:Reserved',
        ...extra,
        'END:VEVENT',
    ].join('\r\n');
}

describe('toReservationDate', () => {
    it('stores all-day dates as UTC midnight of that day', () => {
        const parsed = feed(vevent('a', '20270720', '20270722'));
        const event = Object.values(parsed).find((e) => e?.type === 'VEVENT') as ical.VEvent;
        expect(toReservationDate(event.start).toISOString()).toBe('2027-07-20T00:00:00.000Z');
        expect(toReservationDate(event.end).toISOString()).toBe('2027-07-22T00:00:00.000Z');
    });

    it('uses the UK calendar day for timed events', () => {
        // 23:30 UTC on 19 July is 00:30 BST on the 20th
        expect(toReservationDate(new Date('2027-07-19T23:30:00Z')).toISOString()).toBe('2027-07-20T00:00:00.000Z');
        // In winter UK time equals UTC
        expect(toReservationDate(new Date('2027-01-19T23:30:00Z')).toISOString()).toBe('2027-01-19T00:00:00.000Z');
    });
});

describe('extractFeedEvents', () => {
    const windowStart = utc('2027-01-01');

    it('reads an Airbnb-style feed', () => {
        const events = extractFeedEvents(
            feed(
                vevent('airbnb-1', '20270110', '20270113'),
                vevent('airbnb-2', '20270120', '20270122', ['DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/X'])
            ),
            windowStart
        );
        expect(events).toEqual([
            { uid: 'airbnb-1', startDate: utc('2027-01-10'), endDate: utc('2027-01-13'), isBlock: false },
            { uid: 'airbnb-2', startDate: utc('2027-01-20'), endDate: utc('2027-01-22'), isBlock: false },
        ]);
    });

    it('skips events that ended before the window', () => {
        const events = extractFeedEvents(feed(vevent('old', '20261201', '20261205'), vevent('new', '20270105', '20270107')), windowStart);
        expect(events.map((e) => e.uid)).toEqual(['new']);
    });

    it('keeps an event that ends exactly on the window start', () => {
        const events = extractFeedEvents(feed(vevent('edge', '20261229', '20270101')), windowStart);
        expect(events.map((e) => e.uid)).toEqual(['edge']);
    });

    it('skips zero-length and reversed events', () => {
        const events = extractFeedEvents(feed(vevent('zero', '20270110', '20270110'), vevent('rev', '20270112', '20270110')), windowStart);
        expect(events).toEqual([]);
    });

    it('gives events without a UID a stable date-based one', () => {
        const [event] = extractFeedEvents(feed(vevent(null, '20270110', '20270113')), windowStart);
        expect(event.uid).toBe('nouid:2027-01-10T00:00:00.000Z/2027-01-13T00:00:00.000Z');
    });

    it('ignores non-event components', () => {
        const parsed = feed(
            ['BEGIN:VTIMEZONE', 'TZID:Europe/London', 'BEGIN:STANDARD', 'DTSTART:19701025T020000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000', 'END:STANDARD', 'END:VTIMEZONE'].join('\r\n'),
            vevent('a', '20270110', '20270113')
        );
        expect(extractFeedEvents(parsed, windowStart).map((e) => e.uid)).toEqual(['a']);
    });
});

describe('planSync', () => {
    const now = utc('2027-01-15');
    const ev = (uid: string, start: string, end: string): FeedEvent => ({ uid, startDate: utc(start), endDate: utc(end), isBlock: false });
    const res = (id: string, icalUid: string | null, start: string | Date, end: string | Date): ExistingSyncedReservation => ({
        id,
        icalUid,
        startDate: typeof start === 'string' ? utc(start) : start,
        endDate: typeof end === 'string' ? utc(end) : end,
    });

    it('creates new events and leaves unchanged ones alone', () => {
        const plan = planSync(
            [ev('a', '2027-01-20', '2027-01-22'), ev('b', '2027-02-01', '2027-02-03')],
            [res('r1', 'a', '2027-01-20', '2027-01-22')],
            now
        );
        expect(plan).toEqual({ create: [ev('b', '2027-02-01', '2027-02-03')], update: [], delete: [] });
    });

    it('updates a booking whose dates changed instead of duplicating it', () => {
        const plan = planSync([ev('a', '2027-01-21', '2027-01-24')], [res('r1', 'a', '2027-01-20', '2027-01-22')], now);
        expect(plan.create).toEqual([]);
        expect(plan.update).toEqual([{ id: 'r1', event: ev('a', '2027-01-21', '2027-01-24') }]);
        expect(plan.delete).toEqual([]);
    });

    it('deletes future bookings that left the feed (cancellations)', () => {
        const plan = planSync([], [res('r1', 'a', '2027-01-20', '2027-01-22')], now);
        expect(plan.delete).toEqual(['r1']);
    });

    it('keeps past stays even when they leave the feed', () => {
        const plan = planSync([], [res('past', 'a', '2027-01-01', '2027-01-05')], now);
        expect(plan.delete).toEqual([]);
    });

    it('matches a legacy reservation (no UID) by dates and fills in the UID', () => {
        // Legacy rows were stored at the server's local midnight, e.g. 23:00Z in BST
        const plan = planSync(
            [ev('a', '2027-07-20', '2027-07-22')],
            [res('legacy', null, new Date('2027-07-19T23:00:00Z'), new Date('2027-07-21T23:00:00Z'))],
            utc('2027-07-01')
        );
        expect(plan.create).toEqual([]);
        expect(plan.update).toEqual([{ id: 'legacy', event: ev('a', '2027-07-20', '2027-07-22') }]);
        expect(plan.delete).toEqual([]);
    });

    it('a UID match wins over a legacy date match', () => {
        const plan = planSync(
            [ev('a', '2027-01-20', '2027-01-22')],
            [res('legacy', null, '2027-01-20', '2027-01-22'), res('tagged', 'a', '2027-01-20', '2027-01-22')],
            now
        );
        expect(plan.update).toEqual([]);
        expect(plan.create).toEqual([]);
        expect(plan.delete).toEqual(['legacy']);
    });

    it('removes duplicate copies of the same UID', () => {
        const plan = planSync(
            [ev('a', '2027-01-20', '2027-01-22')],
            [res('r1', 'a', '2027-01-20', '2027-01-22'), res('r2', 'a', '2027-01-20', '2027-01-22')],
            now
        );
        expect(plan.delete).toEqual(['r2']);
    });

    it('two legacy rows with the same dates only absorb one event each', () => {
        const plan = planSync(
            [ev('a', '2027-01-20', '2027-01-22')],
            [res('l1', null, '2027-01-20', '2027-01-22'), res('l2', null, '2027-01-20', '2027-01-22')],
            now
        );
        expect(plan.update).toEqual([{ id: 'l1', event: ev('a', '2027-01-20', '2027-01-22') }]);
        expect(plan.delete).toEqual(['l2']);
    });

    it('an empty feed with no reservations does nothing', () => {
        expect(planSync([], [], now)).toEqual({ create: [], update: [], delete: [] });
    });
});

describe('blocked dates', () => {
    it('tells an Airbnb block from a stay, and never treats a Booking.com stay as a block', () => {
        expect(isAirbnbBlock('Airbnb (Not available)')).toBe(true);
        expect(isAirbnbBlock('Reserved')).toBe(false);
        expect(isAirbnbBlock('CLOSED - Not available')).toBe(false);
        expect(isAirbnbBlock(undefined)).toBe(false);
    });

    it('drops blocks that only repeat a booking from this site, but keeps real stays on those dates', () => {
        const dates = { startDate: utc('2027-02-01'), endDate: utc('2027-02-04') };
        const block = { uid: 'b', ...dates, isBlock: true };
        const stay = { uid: 's', ...dates, isBlock: false };
        expect(dropEchoes([block, stay], [{ ...dates }])).toEqual([stay]);
        expect(dropEchoes([block], [])).toEqual([block]);
    });
});
