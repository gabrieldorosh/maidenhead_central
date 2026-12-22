import { format } from 'date-fns';
import type { Range } from 'react-date-range';

// react-date-range highlights every day when both dates are empty, so "nothing
// chosen yet" uses an invalid end date, which it ignores.
export function emptyRange(): Range {
    return { startDate: undefined, endDate: new Date(NaN), key: 'selection' };
}

export function isRealDate(value: unknown): value is Date {
    return value instanceof Date && !Number.isNaN(value.getTime());
}

export const CHECK_IN_PASSED = 'Your check-in date has passed. Please choose new dates.';

// Dates chosen in a tab that was then left open can go out of date. `today` is
// YYYY-MM-DD in the UK (useUkToday).
export function checkInHasPassed(range: Range, today: string): boolean {
    return isRealDate(range.startDate) && format(range.startDate, 'yyyy-MM-dd') < today;
}

// One wording for the minimum stay everywhere
export function minStayLabel(nights: number): string {
    return `${nights}-night minimum`;
}
