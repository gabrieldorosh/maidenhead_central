// Days and clock times in the UK. The server runs in UTC and visitors can be
// anywhere, so "today" and "9am" always go through here. Pure, so it works in
// the browser too. A day is written "YYYY-MM-DD", which also sorts and compares.

export const DAY_MS = 24 * 60 * 60 * 1000;

const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
const ukClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** The UK day of a moment; today if none is given. */
export function ukDateKey(date = new Date()): string {
    return ukDay.format(date);
}

/** Minutes since midnight on a UK clock. */
export function ukMinutes(date: Date): number {
    const [hours, minutes] = ukClock.format(date).split(':').map(Number);
    return hours * 60 + minutes;
}

/** The moment a UK clock shows that many minutes past midnight on that day. */
export function ukInstant(dateKey: string, minutes: number): Date {
    const midnight = Date.parse(`${dateKey}T00:00:00Z`);
    // UK clocks are 0 or 60 minutes ahead of UTC; read it at noon, after any change
    const offset = ukMinutes(new Date(midnight + DAY_MS / 2)) - 12 * 60;
    return new Date(midnight + (minutes - offset) * 60 * 1000);
}

export function addDaysToKey(dateKey: string, days: number): string {
    return new Date(Date.parse(dateKey) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * The calendar day of a stored stay date. Stay dates are UTC midnight, or the
 * guest's local midnight on older bookings; rounding to the nearest UTC
 * midnight gives the right day for both.
 */
export function stayDayKey(value: string | Date): string {
    return new Date(Math.round(new Date(value).getTime() / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
}
