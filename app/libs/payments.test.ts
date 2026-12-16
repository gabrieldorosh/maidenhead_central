import { describe, expect, it } from 'vitest';

import {
    computePaymentDueAt,
    generatePaymentReference,
    getBankDetails,
    getPaymentDeadlineDays,
    isPaid,
    isPaymentOverdue,
} from './payments';

describe('generatePaymentReference', () => {
    it('looks like MC-XXXXXX with no ambiguous characters', () => {
        for (let i = 0; i < 200; i++) {
            const reference = generatePaymentReference();
            expect(reference).toMatch(/^MC-[2-9A-HJKMNP-Z]{6}$/);
            expect(reference.length).toBeLessThanOrEqual(18); // UK bank reference limit
        }
    });

    it('is practically unique', () => {
        const references = new Set(Array.from({ length: 1000 }, generatePaymentReference));
        expect(references.size).toBeGreaterThan(995);
    });
});

describe('getBankDetails', () => {
    const full = { BANK_ACCOUNT_NAME: ' A Host ', BANK_SORT_CODE: '12-34-56', BANK_ACCOUNT_NUMBER: '12345678' };

    it('reads trimmed details from env', () => {
        expect(getBankDetails(full)).toEqual({ accountName: 'A Host', sortCode: '12-34-56', accountNumber: '12345678' });
    });

    it.each(['BANK_ACCOUNT_NAME', 'BANK_SORT_CODE', 'BANK_ACCOUNT_NUMBER'])('is null when %s is missing or blank', (key) => {
        expect(getBankDetails({ ...full, [key]: undefined })).toBeNull();
        expect(getBankDetails({ ...full, [key]: '  ' })).toBeNull();
    });
});

describe('isPaid', () => {
    it('only PAID counts as paid', () => {
        expect(isPaid({ paymentStatus: 'PAID' })).toBe(true);
        expect(isPaid({ paymentStatus: 'AWAITING' })).toBe(false);
        expect(isPaid({ paymentStatus: null })).toBe(false);
        expect(isPaid({})).toBe(false);
    });
});


describe('payment deadline', () => {
    const day = (iso: string) => new Date(iso);

    it('is off unless PAYMENT_DEADLINE_DAYS is a whole number from 1 to 30', () => {
        expect(getPaymentDeadlineDays({})).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '' })).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '0' })).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '31' })).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '2.5' })).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: 'three' })).toBeNull();
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: ' 3 ' })).toBe(3);
    });

    it('is N days after accepting for stays far away', () => {
        expect(computePaymentDueAt(day('2027-03-01T10:00:00Z'), day('2027-04-01T00:00:00Z'), 3)?.toISOString())
            .toBe('2027-03-04T10:00:00.000Z');
    });

    it('is capped at a day before check-in', () => {
        expect(computePaymentDueAt(day('2027-03-01T10:00:00Z'), day('2027-03-04T00:00:00Z'), 7)?.toISOString())
            .toBe('2027-03-03T00:00:00.000Z');
    });

    it('is not set when the guest would have less than a day to pay', () => {
        expect(computePaymentDueAt(day('2027-03-01T10:00:00Z'), day('2027-03-02T12:00:00Z'), 3)).toBeNull();
    });

    it('is not set when the deadline is off', () => {
        expect(computePaymentDueAt(day('2027-03-01T10:00:00Z'), day('2027-04-01T00:00:00Z'), null)).toBeNull();
    });

    it('is overdue only for accepted, unpaid bookings past the deadline', () => {
        const base = { status: 'ACCEPTED', paymentStatus: 'AWAITING', paymentDueAt: day('2027-03-04T10:00:00Z') };
        const after = day('2027-03-04T10:00:01Z');
        expect(isPaymentOverdue(base, after)).toBe(true);
        expect(isPaymentOverdue(base, day('2027-03-04T10:00:00Z'))).toBe(false);
        expect(isPaymentOverdue({ ...base, paymentStatus: 'PAID' }, after)).toBe(false);
        expect(isPaymentOverdue({ ...base, status: 'CANCELLED' }, after)).toBe(false);
        expect(isPaymentOverdue({ ...base, paymentDueAt: null }, after)).toBe(false);
    });
});
