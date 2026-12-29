import { describe, expect, it } from 'vitest';

import { bookingRefund, guestCancellationRefund, inFreeCancelPeriod, isAskedOnDay, planCancellation } from './cancellation';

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

describe('free cancellation for 24 hours', () => {
    const paidAt = '2027-06-01T14:00:00Z';
    it('covers the day of the confirmation and the next', () => {
        expect(bookingRefund({ startDate: checkIn, paidAt }, '2027-06-01', 1000)).toEqual({ percent: 100, amount: 1000 });
        expect(bookingRefund({ startDate: checkIn, paidAt }, '2027-06-02', 1000).percent).toBe(100);
        expect(bookingRefund({ startDate: checkIn, paidAt }, '2027-06-03', 1000).percent).toBe(0);
    });
    it('needs 7 days between the confirmation and check-in', () => {
        expect(inFreeCancelPeriod({ startDate: checkIn, paidAt: '2027-06-08T20:00:00Z' }, '2027-06-08')).toBe(true);
        expect(inFreeCancelPeriod({ startDate: checkIn, paidAt: '2027-06-09T08:00:00Z' }, '2027-06-09')).toBe(false);
    });
    it("doesn't start again when the difference for new dates is paid", () => {
        const moved = { startDate: '2027-09-01T00:00:00Z', paidAt: '2027-05-12T10:00:00Z', dateChanges: [{ askedOn: '2027-05-10', startDate: checkIn, paidAt: '2027-01-05T10:00:00Z' }] };
        expect(bookingRefund(moved, '2027-05-12', 1000).percent).toBe(50);
    });
});

describe('refunds after moving to other dates', () => {
    const later = new Date('2027-12-01T00:00:00Z');
    const paidAt = '2027-01-05T10:00:00Z';
    const moved = (askedOn: string) => ({ startDate: later, paidAt, dateChanges: [{ askedOn, startDate: checkIn, paidAt }] });

    it('never gives a bigger share than cancelling on the day they asked to move', () => {
        expect(bookingRefund(moved('2027-05-10'), '2027-05-11', 1000).percent).toBe(50); // was in the 50% weeks
        expect(bookingRefund(moved('2027-06-10'), '2027-06-11', 1000).percent).toBe(0); // was inside a month
    });
    it('goes by the new check-in when they moved in good time', () => {
        expect(bookingRefund(moved('2027-04-01'), '2027-09-01', 1000).percent).toBe(100);
        expect(bookingRefund(moved('2027-04-01'), '2027-10-31', 1000).percent).toBe(50);
        expect(bookingRefund(moved('2027-04-01'), '2027-11-20', 1000).percent).toBe(0);
    });
});

describe('isAskedOnDay', () => {
    const booked = new Date('2027-01-05T10:00:00Z');
    const now = new Date('2027-02-01T10:00:00Z');
    it('takes real days from the booking to today', () => {
        expect(isAskedOnDay('2027-01-05', booked, now)).toBe(true);
        expect(isAskedOnDay('2027-02-01', booked, now)).toBe(true);
        for (const bad of ['2027-01-04', '2027-02-02', '2027-01-32', 'yesterday', '']) expect(isAskedOnDay(bad, booked, now)).toBe(false);
    });
});

describe('planCancellation', () => {
    const now = on('2027-05-20');
    const booking = {
        startDate: checkIn, createdAt: on('2027-01-10'), totalPrice: 1000, paymentStatus: 'PAID', paidAt: on('2027-01-11'),
    };

    it('asks who is cancelling once the guest has paid', () => {
        expect(planCancellation(booking, {}, now)).toMatchObject({ ok: false });
        expect(planCancellation({ ...booking, paymentStatus: 'AWAITING' }, {}, now))
            .toEqual({ ok: true, cancellation: { cancelledBy: 'host', cancelRequestedOn: null, refundAmount: null } });
    });

    it('gives everything back when the host cancels', () => {
        expect(planCancellation(booking, { cancelledBy: 'host' }, now)).toMatchObject({ cancellation: { refundAmount: 1000 } });
    });

    it('goes by the day the guest asked, today if not said', () => {
        const by = (requestedOn?: string) => planCancellation(booking, { cancelledBy: 'guest', requestedOn }, now);
        expect(by('2027-05-04')).toMatchObject({ cancellation: { cancelRequestedOn: '2027-05-04', refundAmount: 1000 } });
        expect(by('2027-05-10')).toMatchObject({ cancellation: { refundAmount: 500 } });
        expect(by()).toMatchObject({ cancellation: { cancelRequestedOn: '2027-05-20', refundAmount: 0 } });
        expect(by('2027-05-21')).toMatchObject({ ok: false }); // tomorrow
        expect(by('2027-01-09')).toMatchObject({ ok: false }); // before they booked
    });

    it('counts only what was paid when the difference for new dates never came', () => {
        const moved = { ...booking, totalPrice: 1400, paymentStatus: 'AWAITING', paidBefore: 1000 };
        expect(planCancellation(moved, { cancelledBy: 'host' }, now))
            .toMatchObject({ cancellation: { refundAmount: 1000, totalPrice: 1000, paymentStatus: 'PAID' } });
    });
});
