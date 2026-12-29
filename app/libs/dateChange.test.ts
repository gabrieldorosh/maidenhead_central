import { describe, expect, it } from 'vitest';

import { planDateChange, shortStayDates } from './dateChange';

const now = new Date('2027-01-10T12:00:00Z');
const day = (key: string) => new Date(`${key}T00:00:00Z`);
// £100 a night, 5% off direct: £95 a night, no cleaning fee
const home = { price: 100, minStay: 2 };
const booking = {
    startDate: day('2027-06-15'), endDate: day('2027-06-19'), nights: 4, guestCount: 2, totalPrice: 380,
    paymentStatus: 'PAID', paidAt: new Date('2026-12-01T10:00:00Z'), createdAt: new Date('2026-12-01T09:00:00Z'),
};
const plan = (over: object, start: string, end: string, askedOn = '2027-01-10', at = now) => {
    const result = planDateChange({ ...booking, ...over }, home, { startDate: start, endDate: end, askedOn }, at);
    if (!result.ok) throw new Error(result.error);
    return result.plan;
};
const refuse = (over: object, start: string, end: string, askedOn = '2027-01-10', at = now) => {
    const result = planDateChange({ ...booking, ...over }, home, { startDate: start, endDate: end, askedOn }, at);
    return result.ok ? null : result.error;
};

describe('planDateChange', () => {
    it('costs nothing for the same length at the same price', () => {
        expect(plan({}, '2027-07-01', '2027-07-05')).toMatchObject({ totalPrice: 380, due: 0, refund: 0, maxRefundPercent: 100, late: false, movedBefore: false });
    });

    it('asks for the difference when the new dates cost more', () => {
        expect(plan({}, '2027-07-01', '2027-07-07')).toMatchObject({ totalPrice: 570, alreadyPaid: 380, due: 190, refund: 0 });
        expect(plan({ paymentStatus: 'AWAITING', paidAt: null }, '2027-07-01', '2027-07-07')).toMatchObject({ totalPrice: 570, alreadyPaid: 0, due: 570 });
    });

    it('refunds cheaper dates only while cancelling would be refunded in full', () => {
        expect(plan({}, '2027-07-01', '2027-07-03')).toMatchObject({ totalPrice: 190, due: 0, refund: 190 });
        const may = new Date('2027-05-10T12:00:00Z');
        expect(plan({}, '2027-07-01', '2027-07-03', '2027-05-10', may)).toMatchObject({ totalPrice: 380, due: 0, refund: 0, maxRefundPercent: 50 });
    });

    it('counts what was paid when an earlier difference is still owed', () => {
        const owing = { paymentStatus: 'AWAITING', paidAt: null, paidBefore: 380, totalPrice: 570, dateChanges: [{ askedOn: '2027-01-05', startDate: day('2027-06-15'), paidAt: booking.paidAt }] };
        expect(plan(owing, '2027-08-01', '2027-08-06')).toMatchObject({ totalPrice: 475, alreadyPaid: 380, due: 95, movedBefore: true });
        expect(plan(owing, '2027-08-01', '2027-08-05')).toMatchObject({ totalPrice: 380, due: 0, refund: 0 });
    });

    it('points out a late move, by the day they asked', () => {
        const june = new Date('2027-06-01T12:00:00Z');
        expect(plan({}, '2027-08-01', '2027-08-05', '2027-06-01', june)).toMatchObject({ late: true, maxRefundPercent: 0 });
        expect(plan({}, '2027-08-01', '2027-08-05', '2027-05-14', june)).toMatchObject({ late: false, maxRefundPercent: 50 });
    });

    it('keeps extras at the price they chose, for the new number of nights', () => {
        const extras = [{ id: 'a', name: 'Extra room', price: 10, per: 'night', amount: 40 }, { id: 'b', name: 'Cot', price: 12, per: 'stay', amount: 12 }];
        expect(plan({ extras, totalPrice: 432 }, '2027-07-01', '2027-07-07').quote.extras.map((e) => e.amount)).toEqual([60, 12]);
    });

    it('refuses dates that make no sense', () => {
        expect(refuse({}, '2027-06-15', '2027-06-19')).toMatch('already booked');
        expect(refuse({}, '2027-07-01', '2027-07-02')).toMatch('Minimum stay is 2');
        expect(refuse({}, '2027-07-05', '2027-07-01')).toMatch('after check-in');
        expect(refuse({}, '2027-01-09', '2027-01-12')).toMatch('in the past');
        expect(refuse({}, 'soon', '2027-07-01')).toMatch('Choose the new');
        expect(refuse({}, '2027-07-01', '2027-07-05', '2027-01-11')).toMatch('day the guest asked');
        expect(refuse({}, '2027-07-01', '2027-07-05', '2027-06-15', new Date('2027-06-15T12:00:00Z'))).toMatch('already started');
    });
});

describe('shortStayDates', () => {
    it('shows the year once unless it changes', () => {
        expect(shortStayDates(day('2027-03-05'), day('2027-03-08'))).toBe('Fri 5 Mar – Mon 8 Mar 2027');
        expect(shortStayDates(day('2027-12-30'), day('2028-01-02'))).toBe('Thu 30 Dec 2027 – Sun 2 Jan 2028');
    });
});
