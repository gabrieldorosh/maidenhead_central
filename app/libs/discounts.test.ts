import { describe, expect, it } from 'vitest';

import { applyOffers, currentOffers, describeDiscount, discountApplies, offersByName, validateDiscounts } from './discounts';

const week = { id: 'w', label: 'Week offer', percent: 10, minNights: 5 };
const winter = { id: 'x', label: 'Winter', amount: 50, startDate: '2027-01-01', endDate: '2027-02-28' };

describe('discountApplies', () => {
    it('checks the minimum nights', () => {
        expect(discountApplies(week, 4)).toBe(false);
        expect(discountApplies(week, 5)).toBe(true);
    });

    it('checks the check-in date, inclusive', () => {
        expect(discountApplies(winter, 2, '2027-01-01')).toBe(true);
        expect(discountApplies(winter, 2, '2027-02-28')).toBe(true);
        expect(discountApplies(winter, 2, '2027-03-01')).toBe(false);
        expect(discountApplies(winter, 2, null)).toBe(false);
    });
});

describe('applyOffers', () => {
    it('gives the single offer that takes the most off', () => {
        expect(applyOffers(1000, 5, [week, winter], '2027-01-10')).toEqual([{ id: 'w', label: 'Week offer', amount: 100 }]);
        expect(applyOffers(1000, 5, [winter, week], '2027-01-10')).toEqual([{ id: 'w', label: 'Week offer', amount: 100 }]);
        expect(applyOffers(1000, 3, [week, winter], '2027-01-10')).toEqual([{ id: 'x', label: 'Winter', amount: 50 }]);
    });

    it('never takes more than 80% off', () => {
        const big = [{ id: 'a', label: 'A', percent: 60 }, { id: 'b', label: 'B', percent: 60 }];
        expect(applyOffers(100, 2, big).map((o) => o.amount)).toEqual([60]);
        expect(applyOffers(100, 2, [{ id: 'c', label: 'C', amount: 500 }]).map((o) => o.amount)).toEqual([80]);
    });

    it('rounds to the penny and handles no discounts', () => {
        expect(applyOffers(2466, 5, [{ id: 'a', label: 'A', percent: 13.89 }])[0].amount).toBe(342.53);
        expect(applyOffers(500, 2, null)).toEqual([]);
    });
});

describe('offers for certain nights', () => {
    const january = [
        { id: 'a', label: 'January offer', percent: 40, startDate: '2027-01-04', endDate: '2027-01-07', onNights: true },
        { id: 'b', label: 'January offer', percent: 30, startDate: '2027-01-08', endDate: '2027-01-10', onNights: true },
        { id: 'w', label: 'Weekly stay', percent: 10, minNights: 7 },
    ];

    it('takes each off only the nights it covers, first and last included', () => {
        expect(applyOffers(300, 3, january, '2027-01-04')).toEqual([{ id: 'a', label: 'January offer', amount: 120 }]);
        expect(applyOffers(300, 3, january, '2027-01-02')).toEqual([{ id: 'a', label: 'January offer', amount: 40 }]); // the night of the 4th
        expect(applyOffers(300, 3, january, '2027-01-07')).toEqual([{ id: 'a', label: 'January offer', amount: 100 }]); // 40 + 30 + 30
        expect(applyOffers(300, 3, january, '2027-01-01')).toEqual([]); // leaves on the 4th
    });

    it('gives the other nights the best offer for the stay, without stacking', () => {
        expect(applyOffers(800, 8, january, '2027-01-07')).toEqual([
            { id: 'a', label: 'January offer', amount: 130 }, // 40 + 3 × 30
            { id: 'w', label: 'Weekly stay', amount: 40 }, // 4 × 10
        ]);
    });

    it('gives way to an amount off that saves more, and to no dates', () => {
        const fixed = { id: 'f', label: 'Fixed', amount: 200 };
        expect(applyOffers(300, 3, [...january, fixed], '2027-01-04')).toEqual([{ id: 'f', label: 'Fixed', amount: 200 }]);
        expect(applyOffers(300, 3, january, null)).toEqual([]);
    });

    it('needs a percentage and both dates', () => {
        const night = { label: 'A', percent: 10, startDate: '2027-01-04', endDate: '2027-01-05', onNights: true };
        const result = validateDiscounts([night], () => 'x');
        expect(result.ok && result.discounts[0]).toMatchObject({ onNights: true });
        expect(validateDiscounts([{ ...night, endDate: '' }], () => 'x').ok).toBe(false);
        expect(validateDiscounts([{ ...night, percent: '', amount: 10 }], () => 'x').ok).toBe(false);
    });

    it('reads as one offer on a card', () => {
        expect(offersByName(january)).toEqual([
            { id: 'a', label: 'January offer', headline: 'Up to 40% off' },
            { id: 'w', label: 'Weekly stay', headline: '10% off' },
        ]);
        expect(offersByName([january[0], { ...january[0], id: 'c', percent: 44, minNights: 7 }])[0].headline).toBe('40% off');
        expect(describeDiscount(january[0])).toBe('40% off, nights from 2027-01-04 to 2027-01-07');
    });
});

describe('describeDiscount', () => {
    it('reads naturally', () => {
        expect(describeDiscount(week)).toBe('10% off, stays of 5+ nights');
        expect(describeDiscount(winter)).toBe('£50 off, check-in 2027-01-01 to 2027-02-28');
    });
});

describe('validateDiscounts', () => {
    const id = () => 'new-id';

    it('accepts and tidies a valid list', () => {
        const result = validateDiscounts([{ label: ' Week offer ', percent: '10', minNights: '5', startDate: '', junk: 1 }], id);
        expect(result).toEqual({ ok: true, discounts: [{ id: 'new-id', label: 'Week offer', percent: 10, amount: null, minNights: 5, startDate: null, endDate: null }] });
    });

    it('keeps existing ids', () => {
        const result = validateDiscounts([{ id: 'abc-1', label: 'A', amount: '49.99' }], id);
        expect(result.ok && result.discounts[0]).toMatchObject({ id: 'abc-1', amount: 49.99 });
    });

    it('refuses bad input', () => {
        const bad: unknown[] = [
            [{ label: '', percent: 10 }],
            [{ label: 'A' }],
            [{ label: 'A', percent: 10, amount: 5 }],
            [{ label: 'A', percent: 90 }],
            [{ label: 'A', amount: '1.234' }],
            [{ label: 'A', percent: 10, minNights: 0 }],
            [{ label: 'A', percent: 10, startDate: '1/1/2027' }],
            [{ label: 'A', percent: 10, startDate: '2027-02-01', endDate: '2027-01-01' }],
            'nope',
            Array.from({ length: 11 }, () => ({ label: 'A', percent: 1 })),
        ];
        for (const input of bad) expect(validateDiscounts(input, id).ok).toBe(false);
    });
});

describe('currentOffers', () => {
    it('drops offers whose last check-in date has passed', () => {
        const offers = [
            { id: 'a', label: 'Always', percent: 10 },
            { id: 'b', label: 'Ended', percent: 10, endDate: '2026-12-01' },
            { id: 'c', label: 'Today', amount: 20, endDate: '2026-12-18' },
        ];
        expect(currentOffers(offers, '2026-12-18').map((o) => o.id)).toEqual(['a', 'c']);
        expect(currentOffers(null, '2026-12-18')).toEqual([]);
    });
});
