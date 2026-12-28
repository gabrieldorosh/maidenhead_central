import { describe, expect, it } from 'vitest';

import { averageRating, firstName, isHideReason, reviewCount, stayMonth, validateReview } from './reviews';

const good = { name: ' Sam ', rating: 4, text: ' Lovely quiet house. ' };

describe('validateReview', () => {
    it('tidies a good one', () => {
        expect(validateReview(good)).toEqual({ ok: true, value: { name: 'Sam', rating: 4, text: 'Lovely quiet house.' } });
    });

    it('takes low scores like any other', () => {
        expect(validateReview({ ...good, rating: 1 }).ok).toBe(true);
    });

    it.each([
        [{ ...good, rating: 0 }], [{ ...good, rating: 6 }], [{ ...good, rating: 4.5 }], [{ ...good, rating: '5' }],
        [{ ...good, text: 'Nice' }], [{ ...good, text: 'x'.repeat(2001) }],
        [{ ...good, name: ' ' }], [{ ...good, name: 'x'.repeat(41) }], [null],
    ])('turns away %j', (body) => {
        expect(validateReview(body).ok).toBe(false);
    });
});

it('averages to one decimal place', () => {
    expect(averageRating([])).toBeNull();
    expect(averageRating([{ rating: 5 }, { rating: 4 }, { rating: 5 }])).toBe('4.7');
    expect(averageRating([{ rating: 5 }])).toBe('5.0');
});

it('shows a first name and a month, never more', () => {
    expect(firstName('  Sam Example-Smith ')).toBe('Sam');
    expect(stayMonth(new Date('2027-03-31T00:00:00Z'))).toBe('March 2027');
    expect(reviewCount(1)).toBe('1 review');
    expect(reviewCount(2)).toBe('2 reviews');
});

it('only hides for the listed reasons', () => {
    expect(isHideReason('private')).toBe(true);
    expect(isHideReason('low score')).toBe(false);
    expect(isHideReason('toString')).toBe(false);
});
