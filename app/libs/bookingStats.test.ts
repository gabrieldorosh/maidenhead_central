import { describe, expect, it } from 'vitest';

import { computeBookingStats, TimedRequest } from './bookingStats';

const stay = (startDate: string, endDate: string, totalPrice: number, source: string, listingId = 'a') =>
    ({ id: startDate, listingId, startDate, endDate, totalPrice, source });
const request = (createdAt: string, startDate: string, answeredAt: string | null, status: TimedRequest['status'] = 'ACCEPTED', paymentStatus: string | null = 'PAID') =>
    ({ listingId: 'a', createdAt, startDate, answeredAt, status, paymentStatus });

describe('computeBookingStats', () => {
    it('has nothing to say without bookings', () => {
        expect(computeBookingStats(2027, ['a'], [], [])).toEqual({
            averageNight: null, averageStay: null, bookedAhead: null, replyHours: null, cancelledShare: null,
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
});
