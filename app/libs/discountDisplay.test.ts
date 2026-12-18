import { describe, expect, it } from 'vitest';

import { discountConditions, discountHeadline, featuredOffer, offerNightlyPrice } from './discounts';

describe('discount display on cards', () => {
    it('picks the biggest percentage offer to feature', () => {
        const offers = [
            { id: 'a', label: 'Winter', percent: 10 },
            { id: 'b', label: 'Weekly', percent: 15, minNights: 7 },
            { id: 'c', label: 'Fixed', amount: 50 },
        ];
        expect(featuredOffer(offers)?.id).toBe('b');
        expect(featuredOffer([])).toBeNull();
    });
    it('reads plainly', () => {
        expect(discountHeadline({ id: 'a', label: 'x', amount: 50 })).toBe('£50 off');
        expect(discountConditions({ id: 'a', label: 'x', percent: 10, minNights: 5, startDate: '2027-01-04', endDate: '2027-02-28' })).toBe('5+ nights, check-in 4 Jan to 28 Feb');
        expect(discountConditions({ id: 'a', label: 'x', percent: 10 })).toBeNull();
    });
});

describe('offerNightlyPrice', () => {
    it('takes a percentage straight off the night', () => {
        expect(offerNightlyPrice(215.5, { id: 'a', label: 'x', percent: 10 })).toEqual({ amount: 193.95, nights: null });
    });
    it('spreads a fixed amount over the shortest stay it applies to', () => {
        expect(offerNightlyPrice(493.2, { id: 'a', label: 'x', amount: 50 }, 3)).toEqual({ amount: 476.53, nights: 3 });
        expect(offerNightlyPrice(100, { id: 'a', label: 'x', amount: 70, minNights: 7 }, 2)).toEqual({ amount: 90, nights: 7 });
    });
});
