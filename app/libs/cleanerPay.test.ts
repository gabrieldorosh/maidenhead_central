import { describe, expect, it } from 'vitest';

import { payForClean, readCleanerPay } from './cleanerPay';

describe('readCleanerPay', () => {
    it('reads pounds and pence', () => {
        expect(readCleanerPay('60')).toBe(60);
        expect(readCleanerPay('£47.50')).toBe(47.5);
        expect(readCleanerPay(0)).toBe(0);
    });

    it('treats empty as no amount', () => {
        expect(readCleanerPay('')).toBeNull();
        expect(readCleanerPay(null)).toBeNull();
    });

    it.each(['-5', 'sixty', '1.234', '10001', {}, undefined])('rejects %s', (value) => {
        expect(readCleanerPay(value)).toBeUndefined();
    });
});

describe('payForClean', () => {
    it("uses the clean's own amount before the usual rate", () => {
        expect(payForClean('c1', 80, 60)).toBe(80);
        expect(payForClean('c1', 0, 60)).toBe(0);
        expect(payForClean('c1', null, 60)).toBe(60);
        expect(payForClean('c1', undefined, undefined)).toBeNull();
    });

    it('is nothing when nobody has the clean', () => {
        expect(payForClean(null, 80, 60)).toBeNull();
    });
});
