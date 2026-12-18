import type { Range } from 'react-date-range';

// react-date-range highlights every day when both dates are empty, so "nothing
// chosen yet" uses an invalid end date, which it ignores.
export function emptyRange(): Range {
    return { startDate: undefined, endDate: new Date(NaN), key: 'selection' };
}

export function isRealDate(value: unknown): value is Date {
    return value instanceof Date && !Number.isNaN(value.getTime());
}

// One wording for the minimum stay everywhere
export function minStayLabel(nights: number): string {
    return `${nights}-night minimum`;
}
