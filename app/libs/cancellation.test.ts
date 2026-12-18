import { describe, expect, it } from 'vitest';

import { guestCancellationRefund } from './cancellation';

const checkIn = new Date('2027-06-15T00:00:00Z');
const on = (day: string) => new Date(`${day}T12:00:00Z`);

describe('guestCancellationRefund', () => {
    it('refunds in full 6 weeks or more before check-in', () => {
        expect(guestCancellationRefund(checkIn, on('2027-05-04'), 1000)).toEqual({ percent: 100, amount: 1000 }); // 42 days
        expect(guestCancellationRefund(checkIn, on('2027-01-01'), 1000).percent).toBe(100);
    });

    it('refunds half from 6 weeks to 1 month before', () => {
        expect(guestCancellationRefund(checkIn, on('2027-05-05'), 1000)).toEqual({ percent: 50, amount: 500 }); // 41 days
        expect(guestCancellationRefund(checkIn, on('2027-05-15'), 1426.61)).toEqual({ percent: 50, amount: 713.31 }); // exactly 1 month
    });

    it('refunds nothing inside a month, on the day or after', () => {
        expect(guestCancellationRefund(checkIn, on('2027-05-16'), 1000).percent).toBe(0);
        expect(guestCancellationRefund(checkIn, on('2027-06-15'), 1000).percent).toBe(0);
        expect(guestCancellationRefund(checkIn, on('2027-06-20'), 1000).percent).toBe(0);
    });

    it('counts the UK day, even late at night in summer', () => {
        // 23:30 BST on 4 May is still 4 May in the UK (22:30 UTC)
        expect(guestCancellationRefund(checkIn, new Date('2027-05-04T22:30:00Z'), 100).percent).toBe(100);
        // 00:30 BST on 5 May is 4 May 23:30 UTC, but the 5th in the UK
        expect(guestCancellationRefund(checkIn, new Date('2027-05-04T23:30:00Z'), 100).percent).toBe(50);
    });

    it('handles month ends', () => {
        const march31 = new Date('2027-03-31T00:00:00Z');
        expect(guestCancellationRefund(march31, on('2027-02-28'), 100).percent).toBe(50); // Feb has no 31st
        expect(guestCancellationRefund(march31, on('2027-03-01'), 100).percent).toBe(0);
    });
});
