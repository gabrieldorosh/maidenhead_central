const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Turns a stored stay date into that calendar day at local midnight, for
 * calendars and date labels in the browser.
 *
 * Stay dates are stored as UTC midnight (imports, and website bookings since
 * the stay-date fix), or as the guest's local midnight (older website
 * bookings, e.g. 23:00Z in British Summer Time). Rounding to the nearest UTC
 * midnight gives the right day for both, and reading the UTC parts means a
 * browser outside the UK doesn't shift it by a day.
 */
export function toCalendarDay(value: string | Date): Date {
    const time = new Date(value).getTime();
    const day = new Date(Math.round(time / DAY_MS) * DAY_MS);
    return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
}
