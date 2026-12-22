import { isPaid } from './payments';
import { parseClockTime, ukDateKey } from './checkIn';

// The three guest emails around a stay, matching the messages the host used
// to send on WhatsApp. Kept free of Prisma and email so it can be tested.
//
// - pre-arrival: "it's almost time", 8 days before check-in, from 9am UK
//   (skipped if they paid within those 8 days: the receipt had it all)
// - checkout-reminder: the evening before check-out, from 6pm UK
// - thank-you: on check-out day, 30 minutes after check-out time
//
// The door code email 30 minutes before check-in lives in checkIn.ts.

export type StayEmailKind = 'pre-arrival' | 'checkout-reminder' | 'thank-you';

export const PRE_ARRIVAL_DAYS = 8;
export const PRE_ARRIVAL_FROM = '09:00';
export const CHECKOUT_REMINDER_FROM = '18:00';
export const THANK_YOU_MINUTES_AFTER_CHECK_OUT = 30;
export const DEFAULT_CHECK_OUT_TIME = '10:00';
// A missed run can still send the thank-you up to this many days later
const THANK_YOU_GRACE_DAYS = 2;

export interface StayEmailState {
    status: string;
    paymentStatus?: string | null;
    startDate: Date;
    endDate: Date;
    receiptSentAt?: Date | null;
    preArrivalSentAt?: Date | null;
    checkoutReminderSentAt?: Date | null;
    thankYouSentAt?: Date | null;
}

const ukClock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function ukMinutes(date: Date): number {
    const [h, m] = ukClock.format(date).split(':').map(Number);
    return h * 60 + m;
}

export function addDays(dateKey: string, days: number): string {
    const date = new Date(`${dateKey}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export function isStayEmailDue(
    kind: StayEmailKind,
    request: StayEmailState,
    now: Date,
    { checkOutTime }: { checkOutTime?: string | null } = {}
): boolean {
    if (request.status !== 'ACCEPTED' || !isPaid(request)) return false;

    const today = ukDateKey(now);
    const minutes = ukMinutes(now);
    const checkInDay = ukDateKey(request.startDate);
    const checkOutDay = ukDateKey(request.endDate);

    if (kind === 'pre-arrival') {
        if (request.preArrivalSentAt) return false;
        const from = addDays(checkInDay, -PRE_ARRIVAL_DAYS);
        if (today < from || today >= checkInDay) return false;
        // Paid within the last 8 days: the receipt already had the address and guide
        if (request.receiptSentAt && ukDateKey(request.receiptSentAt) >= from) return false;
        return minutes >= parseClockTime(PRE_ARRIVAL_FROM)!;
    }

    if (kind === 'checkout-reminder') {
        if (request.checkoutReminderSentAt) return false;
        return today === addDays(checkOutDay, -1) && today >= checkInDay && minutes >= parseClockTime(CHECKOUT_REMINDER_FROM)!;
    }

    if (request.thankYouSentAt) return false;
    if (today < checkOutDay || today > addDays(checkOutDay, THANK_YOU_GRACE_DAYS)) return false;
    if (today > checkOutDay) return true;
    const out = parseClockTime(checkOutTime) ?? parseClockTime(DEFAULT_CHECK_OUT_TIME)!;
    return minutes >= out + THANK_YOU_MINUTES_AFTER_CHECK_OUT;
}

/**
 * When the check-out reminder or thank-you should go out, if that's later
 * today. The morning job hands them to Resend with this time, so they don't
 * depend on a job of ours running that evening. Null: not today, or already due.
 */
export function stayEmailLaterToday(
    kind: StayEmailKind,
    request: StayEmailState,
    now: Date,
    options: { checkOutTime?: string | null } = {}
): Date | null {
    if (kind === 'pre-arrival' || isStayEmailDue(kind, request, now, options)) return null;
    const midnight = Date.parse(`${ukDateKey(now)}T00:00:00Z`);
    const offset = ukMinutes(new Date(midnight + 12 * 60 * 60 * 1000)) - 12 * 60;
    const minutes = kind === 'checkout-reminder'
        ? parseClockTime(CHECKOUT_REMINDER_FROM)!
        : (parseClockTime(options.checkOutTime) ?? parseClockTime(DEFAULT_CHECK_OUT_TIME)!) + THANK_YOU_MINUTES_AFTER_CHECK_OUT;
    const at = new Date(midnight + (minutes - offset) * 60 * 1000);
    return at > now && isStayEmailDue(kind, request, at, options) ? at : null;
}
