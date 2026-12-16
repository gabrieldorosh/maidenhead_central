import { describe, expect, it } from 'vitest';

import { generatePaymentReference, getBankDetails, isPaid } from './payments';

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
