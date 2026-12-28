import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

import { toCalendarDay } from './stayDates';

export interface UnbookableDays {
    booked: Date[]; // somebody is staying that night
    tooShort: Date[]; // free, but the gap is shorter than the minimum stay
}

// YYYY-MM-DD. By hand, as date-fns takes several times longer and homes can be closed for years
export const dayKey = (day: Date) =>
    `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

/**
 * Days a guest can't use as a check-in or a check-out. `today` is YYYY-MM-DD.
 *
 * A gap between bookings runs from one booking's check-out day to the next
 * one's check-in day. If the minimum stay fits, every day in it stays
 * selectable, including that last day, which can only be a check-out.
 */
export function unbookableDays(
    reservations: { startDate: string | Date; endDate: string | Date }[],
    minStay: number,
    today: string
): UnbookableDays {
    const bookedNights = new Set<string>();
    let first: Date | null = null;
    let last: Date | null = null; // the final check-out: everything from here is free
    for (const { startDate, endDate } of reservations) {
        const start = toCalendarDay(startDate);
        const end = toCalendarDay(endDate);
        for (let day = start; day < end; day = addDays(day, 1)) {
            bookedNights.add(dayKey(day));
        }
        if (!first || start < first) first = start;
        if (!last || end > last) last = end;
    }

    const result: UnbookableDays = { booked: [], tooShort: [] };
    if (!first || !last) {
        return result;
    }

    const now = parseISO(today);
    let gap: Date[] = []; // free nights since the last booking, from today on
    for (let day = first < now ? first : now; day < last; day = addDays(day, 1)) {
        if (!bookedNights.has(dayKey(day))) {
            if (day >= now) gap.push(day);
            continue;
        }
        // A booked night ends the gap before it, if there was one
        const fits = gap.length > 0 && differenceInCalendarDays(day, gap[0]) >= minStay;
        if (!fits) {
            result.tooShort.push(...gap);
            result.booked.push(day);
        }
        gap = [];
    }
    return result;
}

// The first and last day of every run of days in a row, in order
export function endsOfRuns(days: Date[]): Date[] {
    const sorted = [...days].sort((a, b) => a.getTime() - b.getTime());
    return sorted.filter((day, i) =>
        i === 0 || i === sorted.length - 1
        || differenceInCalendarDays(day, sorted[i - 1]) > 1
        || differenceInCalendarDays(sorted[i + 1], day) > 1
    );
}

// Whether nobody is staying on any night of a stay, and it hasn't started.
// Dates are YYYY-MM-DD.
export function stayIsFree(
    reservations: { startDate: string | Date; endDate: string | Date }[],
    start: string,
    end: string,
    today: string
): boolean {
    const [from, to] = [parseISO(start), parseISO(end)];
    if (!(from < to) || start < today) return false; // also false for days that don't exist
    return !reservations.some(({ startDate, endDate }) => toCalendarDay(startDate) < to && toCalendarDay(endDate) > from);
}
