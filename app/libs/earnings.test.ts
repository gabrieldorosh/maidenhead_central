import { describe, expect, it } from 'vitest';

import { computeEarnings } from './earnings';

const day = (d: string) => `${d}T00:00:00.000Z`;
const base = { year: 2027, listingIds: ['a', 'b'] };

describe('computeEarnings', () => {
    const reservations = [
        // Website, paid, 3 nights in March
        { id: 'w1', listingId: 'a', startDate: day('2027-03-10'), endDate: day('2027-03-13'), totalPrice: 450, source: 'website' },
        // Website, awaiting payment, crosses into April (money in March, nights split)
        { id: 'w2', listingId: 'a', startDate: day('2027-03-30'), endDate: day('2027-04-02'), totalPrice: 300, source: 'website' },
        // Airbnb: nights only
        { id: 'x1', listingId: 'b', startDate: day('2027-03-01'), endDate: day('2027-03-05'), totalPrice: 0, source: 'ical' },
        // Booked directly
        { id: 'm1', listingId: 'b', startDate: day('2027-03-20'), endDate: day('2027-03-22'), totalPrice: 200, source: 'manual' },
        // Blocked: not booked, not available, no clean
        { id: 'b1', listingId: 'a', startDate: day('2027-03-01'), endDate: day('2027-03-08'), totalPrice: 0, source: 'blocked' },
        // Another home, ignored
        { id: 'z1', listingId: 'zzz', startDate: day('2027-03-01'), endDate: day('2027-03-03'), totalPrice: 999, source: 'website' },
        // Previous year check-in: nights in January count, money doesn't
        { id: 'w0', listingId: 'a', startDate: day('2026-12-30'), endDate: day('2027-01-02'), totalPrice: 600, source: 'website' },
    ];
    const requests = [
        { reservationId: 'w1', paymentStatus: 'PAID' },
        { reservationId: 'w2', paymentStatus: 'AWAITING' },
    ];
    const result = computeEarnings({ ...base, reservations, requests });
    const march = result.months[2];
    const april = result.months[3];

    it('counts money in the check-in month, by source', () => {
        expect(march.revenue).toEqual({ website: 750, manual: 200, total: 950 });
        expect(april.revenue.total).toBe(0);
        expect(march.paid).toBe(450);
        expect(march.awaiting).toBe(300);
        expect(march.bookings).toBe(4); // w1, w2, x1, m1
    });

    it('counts nights in the month they fall in', () => {
        expect(march.nights).toEqual({ website: 5, airbnb: 4, manual: 2 }); // w1 3 + w2 2
        expect(april.nights.website).toBe(1);
        expect(march.blockedNights).toBe(7);
    });

    it('works out occupancy against nights that were available', () => {
        expect(march.availableNights).toBe(31 * 2 - 7);
        expect(march.occupancy).toBeCloseTo(11 / 55);
    });

    it('counts a clean per check-out, never for blocks', () => {
        expect(march.cleans).toBe(3); // w1, x1, m1 (w2 checks out in April)
        expect(april.cleans).toBe(1);
    });

    it('adds up cleaner pay in the month of each clean', () => {
        const paid = computeEarnings({
            ...base, reservations: [], requests: [],
            cleanPay: [
                { date: '2027-03-13', pay: 60 },
                { date: '2027-03-31', pay: 47.35 },
                { date: '2027-04-02', pay: 80 },
                { date: '2026-03-13', pay: 500 },
            ],
        });
        expect(paid.months[2].cleanerPay).toBe(107.35);
        expect(paid.months[3].cleanerPay).toBe(80);
        expect(paid.totals.cleanerPay).toBe(187.35);
    });

    it('applies the 5.5% service fee to website bookings only', () => {
        expect(march.serviceFee).toBe(41.25); // 5.5% of £750
    });

    it('handles stays that start in the previous year', () => {
        expect(result.months[0].nights.website).toBe(1);
        expect(result.months[0].revenue.total).toBe(0);
        expect(result.months[0].cleans).toBe(1);
    });

    it('adds up the year', () => {
        expect(result.totals.revenue.total).toBe(950);
        expect(result.totals.cleans).toBe(5);
        expect(result.totals.nights.website).toBe(7);
        expect(result.totals).not.toHaveProperty('month');
    });

    it('is empty without homes', () => {
        const none = computeEarnings({ ...base, listingIds: [], reservations, requests });
        expect(none.totals.revenue.total).toBe(0);
        expect(none.totals.occupancy).toBe(0);
    });

    it('counts what was kept from cancelled bookings, in their check-in month', () => {
        const booking = { listingId: 'a', startDate: day('2027-05-10'), totalPrice: 400 };
        const { months, totals } = computeEarnings({
            ...base, reservations: [], requests: [],
            cancelled: [{ ...booking, refundAmount: 200 }, { ...booking, refundAmount: 400 }, { ...booking, refundAmount: null }, { ...booking, listingId: 'zzz', refundAmount: 0 }],
        });
        expect(months[4]).toMatchObject({ kept: 200, paid: 200, bookings: 0, revenue: { website: 200, total: 200 } });
        expect(totals.kept).toBe(200);
    });

    it('counts a blocked night once, and not when it is booked', () => {
        const { months } = computeEarnings({
            ...base, requests: [],
            reservations: [
                { id: 's', listingId: 'a', startDate: day('2027-05-10'), endDate: day('2027-05-12'), totalPrice: 0, source: 'website' },
                { id: 'x', listingId: 'a', startDate: day('2027-05-10'), endDate: day('2027-05-14'), totalPrice: 0, source: 'ical', isBlock: true },
                { id: 'b', listingId: 'a', startDate: day('2027-05-13'), endDate: day('2027-05-14'), totalPrice: 0, source: 'blocked' },
            ],
        });
        expect(months[4]).toMatchObject({ blockedNights: 2, cleans: 1, nights: { website: 2, airbnb: 0, manual: 0 } });
    });
});
