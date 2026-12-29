import { describe, expect, it } from 'vitest';

import { newDiscounts, stayPercent } from './plan';

const christmas = { id: 'c', label: 'Christmas discount!', percent: 40, startDate: '2026-12-18', endDate: '2027-01-03' };

describe('newDiscounts', () => {
    it('changes the weekly and monthly discounts and keeps the rest', () => {
        const before = [christmas, { id: 'w', label: 'Weekly stay', percent: 8, minNights: 7 }, { id: 'm', label: 'Monthly stay', percent: 20, minNights: 28 }];
        expect(newDiscounts(before, 15, 37)).toEqual([christmas, { ...before[1], percent: 15 }, { ...before[2], percent: 37 }]);
        expect(stayPercent(before, 7)).toBe(8);
    });

    it('adds them when the home has none', () => {
        expect(newDiscounts([], 10, 22)).toEqual([{ label: 'Weekly stay', minNights: 7, percent: 10 }, { label: 'Monthly stay', minNights: 28, percent: 22 }]);
    });
});
