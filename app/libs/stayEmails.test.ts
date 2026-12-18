import { describe, expect, it } from 'vitest';

import { isStayEmailDue, StayEmailState } from './stayEmails';

// Winter, so UK time = UTC
const stay: StayEmailState = {
    status: 'ACCEPTED',
    paymentStatus: 'PAID',
    startDate: new Date('2027-01-20T00:00:00Z'),
    endDate: new Date('2027-01-23T00:00:00Z'),
    receiptSentAt: new Date('2027-01-02T10:00:00Z'),
};
const at = (iso: string) => new Date(iso);

describe('pre-arrival email', () => {
    it('goes 8 days before check-in, from 9am', () => {
        expect(isStayEmailDue('pre-arrival', stay, at('2027-01-12T08:59:00Z'))).toBe(false);
        expect(isStayEmailDue('pre-arrival', stay, at('2027-01-12T09:00:00Z'))).toBe(true);
        expect(isStayEmailDue('pre-arrival', stay, at('2027-01-11T12:00:00Z'))).toBe(false);
    });

    it('catches up on a later day, but not on check-in day', () => {
        expect(isStayEmailDue('pre-arrival', stay, at('2027-01-19T09:30:00Z'))).toBe(true);
        expect(isStayEmailDue('pre-arrival', stay, at('2027-01-20T09:30:00Z'))).toBe(false);
    });

    it('is skipped when they paid within the 8 days, or it already went', () => {
        expect(isStayEmailDue('pre-arrival', { ...stay, receiptSentAt: at('2027-01-15T10:00:00Z') }, at('2027-01-16T10:00:00Z'))).toBe(false);
        expect(isStayEmailDue('pre-arrival', { ...stay, preArrivalSentAt: at('2027-01-12T09:00:00Z') }, at('2027-01-13T10:00:00Z'))).toBe(false);
    });

    it('needs an accepted, paid booking', () => {
        expect(isStayEmailDue('pre-arrival', { ...stay, paymentStatus: 'AWAITING' }, at('2027-01-12T10:00:00Z'))).toBe(false);
        expect(isStayEmailDue('pre-arrival', { ...stay, status: 'CANCELLED' }, at('2027-01-12T10:00:00Z'))).toBe(false);
    });
});

describe('checkout reminder', () => {
    it('goes the evening before check-out, from 6pm, that day only', () => {
        expect(isStayEmailDue('checkout-reminder', stay, at('2027-01-22T17:59:00Z'))).toBe(false);
        expect(isStayEmailDue('checkout-reminder', stay, at('2027-01-22T18:00:00Z'))).toBe(true);
        expect(isStayEmailDue('checkout-reminder', stay, at('2027-01-23T08:00:00Z'))).toBe(false);
        expect(isStayEmailDue('checkout-reminder', { ...stay, checkoutReminderSentAt: at('2027-01-22T18:00:00Z') }, at('2027-01-22T19:00:00Z'))).toBe(false);
    });

    it('works for a one-night stay (the evening of check-in)', () => {
        const oneNight = { ...stay, endDate: new Date('2027-01-21T00:00:00Z') };
        expect(isStayEmailDue('checkout-reminder', oneNight, at('2027-01-20T18:30:00Z'))).toBe(true);
    });

    it('uses UK time in summer', () => {
        const summer = { ...stay, startDate: new Date('2027-07-20T00:00:00Z'), endDate: new Date('2027-07-23T00:00:00Z') };
        expect(isStayEmailDue('checkout-reminder', summer, at('2027-07-22T16:59:00Z'))).toBe(false); // 17:59 BST
        expect(isStayEmailDue('checkout-reminder', summer, at('2027-07-22T17:00:00Z'))).toBe(true); // 18:00 BST
    });
});

describe('thank-you email', () => {
    it('goes 30 minutes after the home’s check-out time', () => {
        expect(isStayEmailDue('thank-you', stay, at('2027-01-23T10:29:00Z'))).toBe(false);
        expect(isStayEmailDue('thank-you', stay, at('2027-01-23T10:30:00Z'))).toBe(true);
        expect(isStayEmailDue('thank-you', stay, at('2027-01-23T11:29:00Z'), { checkOutTime: '11:00' })).toBe(false);
    });

    it('catches up for two days, then gives up', () => {
        expect(isStayEmailDue('thank-you', stay, at('2027-01-25T08:00:00Z'))).toBe(true);
        expect(isStayEmailDue('thank-you', stay, at('2027-01-26T08:00:00Z'))).toBe(false);
        expect(isStayEmailDue('thank-you', { ...stay, thankYouSentAt: at('2027-01-23T10:30:00Z') }, at('2027-01-23T12:00:00Z'))).toBe(false);
    });
});
