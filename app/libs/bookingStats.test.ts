import { describe, expect, it } from 'vitest';

import { computeBookingStats, computeUpcoming, TimedRequest } from './bookingStats';

const stay = (startDate: string, endDate: string, totalPrice: number, source: string, listingId = 'a') =>
    ({ id: startDate, listingId, startDate, endDate, totalPrice, source });
const request = (createdAt: string, startDate: string, answeredAt: string | null, status: TimedRequest['status'] = 'ACCEPTED', paymentStatus: string | null = 'PAID', guestEmail = `${startDate}@example.test`) =>
    ({ listingId: 'a', createdAt, startDate, answeredAt, status, paymentStatus, guestEmail, guestCount: 4 });

describe('computeBookingStats', () => {
    it('has nothing to say without bookings', () => {
        expect(computeBookingStats(2027, ['a'], [], [])).toMatchObject({
            averageNight: null, averageStay: null, bookedAhead: null, replyHours: null, cancelledShare: null, returningShare: null,
        });
    });

    it('averages stays, and prices without Airbnb', () => {
        const stats = computeBookingStats(2027, ['a'], [
            stay('2027-02-01', '2027-02-03', 400, 'website'),
            stay('2027-03-01', '2027-03-05', 0, 'ical'),
            stay('2027-04-01', '2027-04-20', 0, 'blocked'),
            stay('2026-12-30', '2027-01-02', 900, 'website'), // last year's
            stay('2027-02-01', '2027-02-03', 999, 'website', 'b'), // another home
        ], []);
        expect(stats).toMatchObject({ averageNight: 200, averageStay: 3 });
    });

    it('takes the middle time ahead and to answer, and the share cancelled', () => {
        const stats = computeBookingStats(2027, ['a'], [], [
            request('2027-02-01T10:00:00Z', '2027-02-11', '2027-02-01T12:00:00Z'),
            request('2027-02-01T10:00:00Z', '2027-02-21', '2027-02-01T14:00:00Z', 'CANCELLED'),
            request('2027-02-01T10:00:00Z', '2027-08-01', '2027-02-05T10:00:00Z', 'DECLINED', null),
            request('2027-02-01T10:00:00Z', '2027-08-01', null, 'PENDING', null),
            request('2026-02-01T10:00:00Z', '2027-08-01', '2026-09-05T10:00:00Z'),
        ]);
        expect(stats).toMatchObject({ bookedAhead: 15, replyHours: 4, cancelledShare: 0.5 });
    });

    it('groups stays by length, arrival day and nights of the week', () => {
        const stats = computeBookingStats(2027, ['a'], [
            stay('2027-02-05', '2027-02-08', 400, 'website'), // Friday to Monday
            stay('2027-03-01', '2027-03-09', 0, 'ical'), // Monday, eight nights
        ], []);
        expect(stats.lengths.map((row) => row.count)).toEqual([0, 1, 0, 1, 0]);
        expect(stats.arrivals.map((row) => row.count)).toEqual([1, 0, 0, 0, 1, 0, 0]);
        expect(stats.nightsByDay.map((row) => row.count)).toEqual([2, 1, 1, 1, 2, 2, 2]);
    });

    it('knows guests who came back, whatever the capitals in their address', () => {
        const stats = computeBookingStats(2027, ['a'], [], [
            request('2026-02-01T10:00:00Z', '2026-03-01', null, 'ACCEPTED', 'PAID', 'ann@example.test'),
            request('2027-02-01T10:00:00Z', '2027-02-04', null, 'ACCEPTED', 'PAID', 'Ann@example.test'),
            request('2027-02-01T10:00:00Z', '2027-06-04', null, 'ACCEPTED', 'PAID', 'bob@example.test'),
        ]);
        expect(stats.returningShare).toBe(0.5);
        expect(stats.ahead.map((row) => row.count)).toEqual([1, 0, 0, 1]);
        expect(stats.groups.map((row) => row.count)).toEqual([0, 2, 0, 0]);
    });
});

describe('computeUpcoming', () => {
    it('counts nights from tonight, without blocked ones', () => {
        expect(computeUpcoming('2027-02-10', 30, ['a', 'b'], [
            stay('2027-02-08', '2027-02-12', 400, 'website'), // two nights left
            stay('2027-03-10', '2027-03-20', 400, 'website'), // the last two of the 30
            stay('2027-02-20', '2027-02-25', 0, 'blocked', 'b'),
            stay('2027-02-11', '2027-02-13', 0, 'blocked'), // one of them is booked
            stay('2027-02-20', '2027-02-25', 0, 'website', 'c'),
        ])).toEqual({ days: 30, booked: 4, available: 54 });
    });
});
