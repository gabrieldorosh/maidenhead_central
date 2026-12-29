import { describe, expect, it } from 'vitest';

import { bookingTodo, groupHostBookings, countPastStays, firstCheckOut } from './hostBookings';
import { stayDayKey } from './ukTime';

const req = (id: string, status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED', start: string, end: string, extra = {}) => ({
    id, status, startDate: `${start}T00:00:00.000Z`, endDate: `${end}T00:00:00.000Z`,
    createdAt: '2027-01-01T00:00:00.000Z', reservationId: null as string | null, ...extra,
});
const res = (id: string, source: string, start: string, end: string, totalPrice = 300) => ({
    id, source, totalPrice, startDate: `${start}T00:00:00.000Z`, endDate: `${end}T00:00:00.000Z`,
});

describe('groupHostBookings', () => {
    const today = '2027-03-10';

    it('shows an accepted request once, not again as its reservation', () => {
        const groups = groupHostBookings(
            [req('r1', 'ACCEPTED', '2027-03-20', '2027-03-22', { reservationId: 'x1' })],
            [res('x1', 'website', '2027-03-20', '2027-03-22')],
            today,
        );
        expect(groups.upcoming.map((b) => b.id)).toEqual(['r1']);
    });

    it('splits stays into upcoming (soonest first) and past (latest first), and leaves out blocks', () => {
        const groups = groupHostBookings(
            [],
            [
                res('later', 'ical', '2027-04-01', '2027-04-03', 0),
                res('now', 'manual', '2027-03-08', '2027-03-10'), // checks out today: still upcoming
                res('old', 'website', '2027-01-01', '2027-01-03'),
                res('older', 'website', '2026-12-01', '2026-12-03'),
                res('block', 'blocked', '2027-03-15', '2027-03-16', 0),
            ],
            today,
        );
        expect(groups.upcoming.map((b) => b.id)).toEqual(['now', 'later']);
        expect(groups.past.map((b) => b.id)).toEqual(['old', 'older']);
    });

    it('puts pending requests in waiting and declined or cancelled ones in closed', () => {
        const groups = groupHostBookings(
            [
                req('p2', 'PENDING', '2027-05-01', '2027-05-03'),
                req('p1', 'PENDING', '2027-04-01', '2027-04-03'),
                req('d', 'DECLINED', '2027-04-01', '2027-04-03', { decidedAt: '2027-02-01T00:00:00.000Z' }),
                req('c', 'CANCELLED', '2027-04-01', '2027-04-03', { decidedAt: '2027-02-05T00:00:00.000Z' }),
            ],
            [],
            today,
        );
        expect(groups.waiting.map((r) => r.id)).toEqual(['p1', 'p2']);
        expect(groups.closed.map((r) => r.id)).toEqual(['c', 'd']);
        expect(groups.upcoming).toEqual([]);
    });
});

describe('stayDayKey', () => {
    it('rounds older local-midnight dates to the right day', () => {
        expect(stayDayKey('2027-07-19T23:00:00.000Z')).toBe('2027-07-20');
    });
});

describe('bookingTodo', () => {
    it('asks for payment first, then a door code', () => {
        expect(bookingTodo({ status: 'ACCEPTED', paymentStatus: 'AWAITING' })).toBe('payment');
        expect(bookingTodo({ status: 'ACCEPTED', paymentStatus: 'PAID', hasDoorCode: false })).toBe('door-code');
        expect(bookingTodo({ status: 'ACCEPTED', paymentStatus: 'PAID', hasDoorCode: true })).toBeNull();
        expect(bookingTodo({ status: 'PENDING' })).toBeNull();
    });
});

describe('past stays, loaded after the page', () => {
    it('splits stays on the same day the page does, also for old local-midnight dates', () => {
        const since = firstCheckOut('2026-07-10').getTime();
        for (let time = Date.UTC(2026, 6, 8); time < Date.UTC(2026, 6, 12); time += 15 * 60 * 1000) {
            expect(time >= since).toBe(stayDayKey(new Date(time)) >= '2026-07-10');
        }
    });

    it('counts each stay once and leaves blocked dates out', () => {
        expect(countPastStays([{ reservationId: 'a' }, { reservationId: null }], [
            { id: 'a', source: 'website', totalPrice: 100 },
            { id: 'b', source: 'ical', totalPrice: 0 },
            { id: 'c', source: 'blocked', totalPrice: 0 },
            { id: 'd', source: 'ical', totalPrice: 0, isBlock: true },
        ])).toBe(3);
    });
});
