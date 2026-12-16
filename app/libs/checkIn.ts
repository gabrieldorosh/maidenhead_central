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

// Why the check-in email can't go yet, or null if it's due now. The guest
// gets it from the morning of check-in day until check-out, once paid and a
// door code is set; whichever of those happens last triggers it.
export function checkInEmailBlocker(request: CheckInState, now: Date): CheckInBlocker | null {
    if (request.status !== 'ACCEPTED') return 'not-accepted';
    if (request.checkInEmailSentAt) return 'already-sent';
    if (now >= request.endDate) return 'stay-over';
    if (!isPaid(request)) return 'not-paid';
    if (!request.doorCodeEncrypted) return 'no-door-code';
    if (ukDateKey(now) < ukDateKey(request.startDate)) return 'too-early';
    return null;
}

export function isCheckInEmailDue(request: CheckInState, now: Date): boolean {
    return checkInEmailBlocker(request, now) === null;
}

// The host is reminded to set the lockbox from the day before check-in.
export function isHostReminderDue(request: CheckInState, now: Date): boolean {
    if (request.status !== 'ACCEPTED' || request.hostReminderSentAt) return false;
    if (now >= request.endDate) return false;
    return ukDateKey(now) >= addDays(ukDateKey(request.startDate), -1);
}
