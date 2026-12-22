import { describe, expect, it } from 'vitest';

import { checkInHasPassed, emptyRange } from './dateRange';

describe('checkInHasPassed', () => {
    const range = { startDate: new Date(2026, 11, 21), endDate: new Date(2026, 11, 24), key: 'selection' };

    it('is false up to and including the check-in day', () => {
        expect(checkInHasPassed(range, '2026-12-20')).toBe(false);
        expect(checkInHasPassed(range, '2026-12-21')).toBe(false);
    });

    it('is true from the day after check-in, even if check-out is still to come', () => {
        expect(checkInHasPassed(range, '2026-12-22')).toBe(true);
        expect(checkInHasPassed(range, '2027-01-01')).toBe(true);
    });

    it('is false when nothing is chosen', () => {
        expect(checkInHasPassed(emptyRange(), '2026-12-22')).toBe(false);
    });
});
