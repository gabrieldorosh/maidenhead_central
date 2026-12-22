import { isPaid } from './payments';

// When the check-in email (#59) and the host's lockbox reminder (#58) are due.
// Kept free of Prisma and email so it can be tested on its own.

const ukDay = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

// "YYYY-MM-DD" of the given moment in UK time. Works for both browser local
// midnights (website bookings) and UTC midnights (imported bookings).
export function ukDateKey(date: Date): string {
    return ukDay.format(date);
}

function addDays(dateKey: string, days: number): string {
    const date = new Date(`${dateKey}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export interface CheckInState {
    status: string;
    startDate: Date;
    endDate: Date;
    paymentStatus?: string | null;
    doorCodeEncrypted?: string | null;
    checkInEmailSentAt?: Date | null;
    hostReminderSentAt?: Date | null;
}

export type CheckInBlocker = 'not-accepted' | 'not-paid' | 'no-door-code' | 'too-early' | 'stay-over' | 'already-sent';

// Agreed with the client: the door code goes out 30 minutes before check-in
export const SEND_MINUTES_BEFORE_CHECK_IN = 30;
// When a home has no check-in time saved
export const DEFAULT_CHECK_IN_TIME = '15:00';

const ukClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Minutes since midnight, UK time
function ukMinutes(date: Date): number {
    const [h, m] = ukClock.format(date).split(':').map(Number);
    return h * 60 + m;
}

// "16:00" or "4pm"-ish input to minutes since midnight, or null
export function parseClockTime(value: string | null | undefined): number | null {
    const match = value?.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? 0);
    const meridiem = match[3]?.toLowerCase();
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
}

// "HH:MM" when the check-in email goes out for a check-in time
export function sendTimeFor(checkInTime: string | null | undefined): string {
    const minutes = (parseClockTime(checkInTime) ?? parseClockTime(DEFAULT_CHECK_IN_TIME)!) - SEND_MINUTES_BEFORE_CHECK_IN;
    const safe = Math.max(0, minutes);
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

// The moment the check-in email goes out: that UK time on check-in day
export function sendInstantFor(startDate: Date, checkInTime: string | null | undefined): Date {
    const midnight = Date.parse(`${ukDateKey(startDate)}T00:00:00Z`);
    // UK clocks are 0 or 60 minutes ahead of UTC; read it at noon, after any change
    const offset = ukMinutes(new Date(midnight + 12 * 60 * 60 * 1000)) - 12 * 60;
    return new Date(midnight + (parseClockTime(sendTimeFor(checkInTime))! - offset) * 60 * 1000);
}

export interface BlockerOptions {
    checkInTime?: string | null; // the home's check-in time, e.g. "16:00"
    anyTimeOnTheDay?: boolean; // host pressing Send: skip the time of day
}

// Why the check-in email can't go yet, or null if it's due now. The guest
// gets it from 30 minutes before check-in until check-out, once paid and a
// door code is set; whichever of those happens last triggers it.
export function checkInEmailBlocker(request: CheckInState, now: Date, options: BlockerOptions = {}): CheckInBlocker | null {
    if (request.status !== 'ACCEPTED') return 'not-accepted';
    if (request.checkInEmailSentAt) return 'already-sent';
    if (now >= request.endDate) return 'stay-over';
    if (!isPaid(request)) return 'not-paid';
    if (!request.doorCodeEncrypted) return 'no-door-code';
    const today = ukDateKey(now);
    const checkInDay = ukDateKey(request.startDate);
    if (today < checkInDay) return 'too-early';
    if (today === checkInDay && !options.anyTimeOnTheDay) {
        const sendAt = parseClockTime(sendTimeFor(options.checkInTime))!;
        if (ukMinutes(now) < sendAt) return 'too-early';
    }
    return null;
}

export function isCheckInEmailDue(request: CheckInState, now: Date, options: BlockerOptions = {}): boolean {
    return checkInEmailBlocker(request, now, options) === null;
}

// The host is reminded to set the lockbox from the day before check-in.
export function isHostReminderDue(request: CheckInState, now: Date): boolean {
    if (request.status !== 'ACCEPTED' || request.hostReminderSentAt) return false;
    if (now >= request.endDate) return false;
    return ukDateKey(now) >= addDays(ukDateKey(request.startDate), -1);
}
