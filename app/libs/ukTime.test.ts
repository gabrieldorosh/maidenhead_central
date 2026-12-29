import { describe, expect, it } from 'vitest';

import { addDaysToKey, stayDayKey, ukDateKey, ukInstant, ukMinutes } from './ukTime';

describe('UK days and clock times', () => {
    it('uses the UK day, an hour ahead of UTC in summer', () => {
        expect(ukDateKey(new Date('2027-07-19T23:30:00Z'))).toBe('2027-07-20');
        expect(ukDateKey(new Date('2027-12-19T23:30:00Z'))).toBe('2027-12-19');
        expect(ukMinutes(new Date('2027-07-20T08:15:00Z'))).toBe(9 * 60 + 15);
    });

    it('finds the moment of a UK clock time, on days the clocks change too', () => {
        expect(ukInstant('2027-07-20', 9 * 60).toISOString()).toBe('2027-07-20T08:00:00.000Z');
        expect(ukInstant('2027-12-20', 9 * 60).toISOString()).toBe('2027-12-20T09:00:00.000Z');
        expect(ukInstant('2027-03-28', 15 * 60).toISOString()).toBe('2027-03-28T14:00:00.000Z');
        expect(ukInstant('2027-10-31', 15 * 60).toISOString()).toBe('2027-10-31T15:00:00.000Z');
    });

    it('counts days across months, years and clock changes', () => {
        expect(addDaysToKey('2027-12-31', 1)).toBe('2028-01-01');
        expect(addDaysToKey('2027-03-29', -2)).toBe('2027-03-27');
    });

    it('reads old local-midnight stay dates as the day the guest chose', () => {
        expect(stayDayKey('2027-07-09T23:00:00Z')).toBe('2027-07-10');
        expect(stayDayKey(new Date('2027-07-10T00:00:00Z'))).toBe('2027-07-10');
    });
});
