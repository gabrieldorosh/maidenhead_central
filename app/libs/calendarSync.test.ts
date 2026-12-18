import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    createMany: vi.fn(),
    update: vi.fn(),
    deleteMany: vi.fn(),
    transaction: vi.fn(),
}));

vi.mock('axios', () => ({ default: { get: mocks.get } }));
vi.mock('./prismadb', () => ({
    default: {
        listing: { findUnique: mocks.findUnique },
        reservation: {
            findMany: mocks.findMany,
            createMany: mocks.createMany,
            update: mocks.update,
            deleteMany: mocks.deleteMany,
        },
        $transaction: mocks.transaction,
    },
}));

import calendarSync, { feedReservationWhere } from './calendarSync';

const URL = 'https://www.airbnb.co.uk/calendar/ical/1.ics?s=abc';
const LISTING = 'L'.padEnd(24, '0');

const future = (days: number) => {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10).replace(/-/g, '');
};

const feed = (events: { uid: string; start: string; end: string }[]) => [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    ...events.flatMap((e) => [
        'BEGIN:VEVENT',
        `UID:${e.uid}`,
        `DTSTART;VALUE=DATE:${e.start}`,
        `DTEND;VALUE=DATE:${e.end}`,
        'SUMMARY:Reserved',
        'END:VEVENT',
    ]),
    'END:VCALENDAR',
].join('\r\n');

describe('calendarSync', () => {
    beforeEach(() => {
        Object.values(mocks).forEach((m) => m.mockClear());
        mocks.findUnique.mockImplementation(async () => ({ id: LISTING, userId: 'owner' }));
        mocks.findMany.mockImplementation(async () => []);
        // Each write returns a tag so we can see what went into the transaction
        mocks.createMany.mockImplementation((args) => ({ op: 'createMany', args }));
        mocks.update.mockImplementation((args) => ({ op: 'update', args }));
        mocks.deleteMany.mockImplementation((args) => ({ op: 'deleteMany', args }));
        mocks.transaction.mockImplementation(async (ops: { op: string }[]) =>
            ops.map((o) => (o.op === 'deleteMany' ? { count: 4 } : {})));
    });

    it('writes every change in one transaction', async () => {
        mocks.get.mockImplementation(async () => ({ data: feed([
            { uid: 'new@airbnb', start: future(10), end: future(12) },
            { uid: 'moved@airbnb', start: future(20), end: future(23) },
        ]) }));
        mocks.findMany.mockImplementation(async () => [
            { id: 'r-moved', icalUid: 'moved@airbnb', startDate: new Date(), endDate: new Date() },
            { id: 'r-gone', icalUid: 'gone@airbnb', startDate: new Date(Date.now() + 5 * 864e5), endDate: new Date(Date.now() + 7 * 864e5) },
        ]);

        const result = await calendarSync({ icsUrl: URL, listingId: LISTING });

        expect(result).toMatchObject({ success: true, created: 1, updated: 1, deleted: 1 });
        expect(mocks.transaction).toHaveBeenCalledTimes(1);
        const ops = mocks.transaction.mock.calls[0][0].map((o: { op: string }) => o.op);
        expect(ops).toEqual(['createMany', 'update', 'deleteMany']);
        expect(mocks.createMany.mock.calls[0][0].data[0]).toMatchObject({ listingId: LISTING, userId: 'owner', source: 'ical', icalUid: 'new@airbnb', totalPrice: 0 });
    });

    it('skips the transaction when nothing changed', async () => {
        mocks.get.mockImplementation(async () => ({ data: feed([]) }));
        const result = await calendarSync({ icsUrl: URL, listingId: LISTING });
        expect(result).toMatchObject({ created: 0, updated: 0, deleted: 0 });
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it('a forced resync clears and re-imports in the same transaction', async () => {
        mocks.get.mockImplementation(async () => ({ data: feed([{ uid: 'a', start: future(3), end: future(5) }]) }));
        const result = await calendarSync({ icsUrl: URL, listingId: LISTING, forceResync: true });
        const ops = mocks.transaction.mock.calls[0][0].map((o: { op: string }) => o.op);
        expect(ops).toEqual(['deleteMany', 'createMany']);
        expect(result).toMatchObject({ created: 1, deleted: 4 });
        expect(mocks.findMany).not.toHaveBeenCalled();
    });

    it('refuses a response that is not a calendar, without writing', async () => {
        mocks.get.mockImplementation(async () => ({ data: '<html>Error</html>' }));
        vi.spyOn(console, 'error').mockImplementation(() => {});
        await expect(calendarSync({ icsUrl: URL, listingId: LISTING })).rejects.toThrow('not an iCalendar feed');
        expect(mocks.transaction).not.toHaveBeenCalled();
    });

    it('refuses feed URLs outside the allow-list', async () => {
        await expect(calendarSync({ icsUrl: 'https://evil.example/cal.ics', listingId: LISTING })).rejects.toThrow();
        expect(mocks.get).not.toHaveBeenCalled();
    });

    it('an extra feed only touches its own reservations and tags new ones', async () => {
        const FEED = 'f'.repeat(24);
        mocks.get.mockImplementation(async () => ({ data: feed([{ uid: 'b@booking', start: future(8), end: future(9) }]) }));
        await calendarSync({ icsUrl: 'https://admin.booking.com/ical.html?t=x', listingId: LISTING, feedId: FEED });
        expect(mocks.findMany.mock.calls[0][0].where).toMatchObject(feedReservationWhere(LISTING, FEED));
        expect(mocks.createMany.mock.calls[0][0].data[0]).toMatchObject({ feedId: FEED, icalUid: 'b@booking' });
    });

    it('the main feed leaves extra feeds alone and adds no feedId', async () => {
        mocks.get.mockImplementation(async () => ({ data: feed([{ uid: 'a', start: future(3), end: future(5) }]) }));
        await calendarSync({ icsUrl: URL, listingId: LISTING });
        expect(mocks.findMany.mock.calls[0][0].where).toMatchObject(feedReservationWhere(LISTING, null));
        expect(mocks.createMany.mock.calls[0][0].data[0]).not.toHaveProperty('feedId');
    });
});

describe('feedReservationWhere', () => {
    it('scopes the main feed to reservations without a feedId, null or missing', () => {
        expect(feedReservationWhere('L', null).AND).toContainEqual({ OR: [{ feedId: null }, { feedId: { isSet: false } }] });
    });

    it('scopes an extra feed to its own id', () => {
        expect(feedReservationWhere('L', 'F').AND).toContainEqual({ feedId: 'F' });
    });
});
