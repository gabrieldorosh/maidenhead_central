// Cancellation policy agreed with the client (18 Dec 2026): a full refund up to
// 6 weeks before check-in, half up to 1 month before, nothing after that or
// for a no-show. If the host cancels, the guest gets everything back.
import { roundMoney } from './money';

export const FULL_REFUND_DAYS = 42; // 6 weeks
export const HALF_REFUND_MONTHS = 1;

export const CANCELLATION_POLICY_LINES = [
    'Cancel at least 6 weeks before check-in for a full refund.',
    'Cancel at least 1 month before check-in for a 50% refund.',
    'After that, or if you don’t arrive, there is no refund.',
    'If we have to cancel, you get a full refund.',
];

export const CANCELLATION_POLICY_SHORT = 'Full refund up to 6 weeks before check-in, 50% up to 1 month before.';

const DAY_MS = 24 * 60 * 60 * 1000;
const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });

// UTC midnight of a UK calendar day, so whole days can be counted
const ukMidnight = (date: Date) => new Date(`${ukDay.format(date)}T00:00:00Z`);

export interface Refund {
    percent: 0 | 50 | 100;
    amount: number;
}

/**
 * What a guest gets back if they cancel at `cancelledAt` (any time that UK
 * day counts) for a stay starting `checkIn` (a stay date: UTC midnight).
 */
export function guestCancellationRefund(checkIn: Date, cancelledAt: Date, paid: number): Refund {
    const today = ukMidnight(cancelledAt);
    const start = new Date(Date.UTC(checkIn.getUTCFullYear(), checkIn.getUTCMonth(), checkIn.getUTCDate()));
    const daysBefore = Math.round((start.getTime() - today.getTime()) / DAY_MS);

    // "1 month before": the same day of the month, one month earlier (clamped to the month's end)
    const monthBefore = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - HALF_REFUND_MONTHS, 1));
    const lastDay = new Date(Date.UTC(monthBefore.getUTCFullYear(), monthBefore.getUTCMonth() + 1, 0)).getUTCDate();
    monthBefore.setUTCDate(Math.min(start.getUTCDate(), lastDay));

    const percent: Refund['percent'] = daysBefore >= FULL_REFUND_DAYS ? 100 : today <= monthBefore ? 50 : 0;
    return { percent, amount: roundMoney((paid * percent) / 100) };
}
