import { describe, expect, it } from 'vitest';

import { discountConditions, discountHeadline, featuredOffer } from './discounts';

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
