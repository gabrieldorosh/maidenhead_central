import type { MonthEarnings, YearEarnings } from '../libs/earnings';
import type { YearRequestStats } from '../libs/requestStats';

export interface InsightsYear {
    earnings: YearEarnings;
    requests: YearRequestStats;
}

export const percent = (value: number) => `${Math.round(value * 100)}%`;

export const nightsOf = ({ nights }: Pick<MonthEarnings, 'nights'>) => nights.website + nights.airbnb + nights.manual;

export const monthName = (month: number, style: 'narrow' | 'short' | 'long') =>
    new Intl.DateTimeFormat('en-GB', { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month, 1)));

// A round number at or above the largest value, so half of it is round too
export function niceMax(value: number): number {
    if (value <= 2) return 2;
    const size = 10 ** Math.floor(Math.log10(value));
    return [1, 1.2, 1.6, 2, ...(size >= 10 ? [3] : []), 4, 6, 8, 10].map((step) => step * size).find((top) => top >= value)!;
}

/** "14 Jan" for a day, "January" or "Jan" for a month. */
export function dateName(key: string, long = false): string {
    const isMonth = key.length === 7;
    return new Intl.DateTimeFormat('en-GB', isMonth
        ? { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }
        : { weekday: long ? 'short' : undefined, day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(isMonth ? `${key}-01` : key));
}

/** "4.2%": one decimal place while it's small enough to matter. */
export const finePercent = (value: number) => `${(value * 100).toFixed(value > 0 && value < 0.1 ? 1 : 0)}%`;
