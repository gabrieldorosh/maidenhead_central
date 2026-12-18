import { describe, expect, it } from 'vitest';

import { DIRECT_BOOKING_DISCOUNT_PERCENT, quoteStay } from './pricing';

describe('quoteStay', () => {
    it('takes 5% off for booking direct', () => {
        expect(DIRECT_BOOKING_DISCOUNT_PERCENT).toBe(5);
        expect(quoteStay(3, 150)).toEqual({ nights: 3, nightlyPrice: 150, subtotal: 450, discount: 23, total: 427 });
    });

    it('rounds the discount to whole pounds', () => {
        expect(quoteStay(2, 175).discount).toBe(18); // 17.50 rounds up
        expect(quoteStay(1, 109).discount).toBe(5); // 5.45
    });

    it('can be switched off', () => {
        expect(quoteStay(2, 100, 0)).toMatchObject({ discount: 0, total: 200 });
    });

    it('never goes negative for no nights', () => {
        expect(quoteStay(0, 150)).toMatchObject({ subtotal: 0, discount: 0, total: 0 });
    });
});
