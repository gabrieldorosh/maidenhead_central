import { describe, expect, it } from 'vitest';

import {
    computePaymentDueAt,
    generatePaymentReference,
    referencePropertyCode,
    getBankDetails,
    getPaymentDeadlineDays,
    isPaid,
    isPaymentOverdue,
} from './payments';

describe('generatePaymentReference', () => {
    const checkIn = new Date('2027-03-15T00:00:00Z');

    it('is MC, postcode end, check-in MMDD and a short code', () => {
        for (let i = 0; i < 200; i++) {
            const reference = generatePaymentReference('5DY', checkIn);
            expect(reference).toMatch(/^MC5DY0315[2-9A-HJKMNP-Z]{2}$/);
            expect(reference.length).toBeLessThanOrEqual(18); // UK bank reference limit
        }
    });

    it('pads single-digit months and days', () => {
        expect(generatePaymentReference('5DY', new Date('2027-01-05T00:00:00Z'))).toMatch(/^MC5DY0105/);
    });
});

describe('bank-safe references', () => {
    it('uses only letters and digits, even with the name fallback code', () => {
        const reference = generatePaymentReference(referencePropertyCode(null, 'Stonefield Park'), new Date('2027-12-31T00:00:00Z'));
        expect(reference).toMatch(/^MCSTO1231[2-9A-HJKMNP-Z]{2}$/);
        expect(reference.length).toBeLessThanOrEqual(18);
    });
});

describe('referencePropertyCode', () => {
    it('takes the inward part of the postcode', () => {
        expect(referencePropertyCode('1 Edith Road\nMaidenhead\nSL6 5DY', 'Edith Road')).toBe('5DY');
        expect(referencePropertyCode('sl65dy', 'x')).toBe('5DY');
    });

    it('falls back to the first letters of the name', () => {
        expect(referencePropertyCode(null, 'Stonefield Park')).toBe('STO');
        expect(referencePropertyCode('', 'A')).toBe('AXX');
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

    it('is 3 days unless PAYMENT_DEADLINE_DAYS says otherwise', () => {
        expect(getPaymentDeadlineDays({})).toBe(3);
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '' })).toBe(3);
        expect(getPaymentDeadlineDays({ PAYMENT_DEADLINE_DAYS: '7' })).toBe(7);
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

    it('is overdue only for accepted, unpaid bookings once the due day is over', () => {
        const base = { status: 'ACCEPTED', paymentStatus: 'AWAITING', paymentDueAt: day('2027-03-04T10:00:00Z') };
        const after = day('2027-03-05T00:00:01Z');
        expect(isPaymentOverdue(base, after)).toBe(true);
        expect(isPaymentOverdue(base, day('2027-03-04T23:59:00Z'))).toBe(false);
        expect(isPaymentOverdue({ ...base, paymentStatus: 'PAID' }, after)).toBe(false);
        expect(isPaymentOverdue({ ...base, status: 'CANCELLED' }, after)).toBe(false);
        expect(isPaymentOverdue({ ...base, paymentDueAt: null }, after)).toBe(false);
    });
});
