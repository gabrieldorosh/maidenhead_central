import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';

import { toCalendarDay } from './stayDates';

const day = (value: string) => format(toCalendarDay(value), 'yyyy-MM-dd');

describe('toCalendarDay', () => {
    it('reads UTC-midnight stay dates as that day', () => {
        expect(day('2027-01-10T00:00:00.000Z')).toBe('2027-01-10');
        expect(day('2027-07-10T00:00:00.000Z')).toBe('2027-07-10');
    });

    it('reads older local-midnight bookings (BST) as the intended day', () => {
        expect(day('2027-07-09T23:00:00.000Z')).toBe('2027-07-10');
    });

    it('returns local midnight', () => {
        const d = toCalendarDay('2027-07-10T00:00:00.000Z');
        expect([d.getHours(), d.getMinutes()]).toEqual([0, 0]);
    });
});
