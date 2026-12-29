// Cancellation policy agreed with the client (18 Dec 2026): a full refund up to
// 6 weeks before check-in, half up to 1 month before, nothing after that or
// for a no-show. If the host cancels, the guest gets everything back.
// Also free for 24 hours after the booking is confirmed (29 Dec 2026).
import { amountPaid } from './amountPaid';
import { roundMoney } from './money';
import { DAY_MS, ukDateKey } from './ukTime';

export const FULL_REFUND_DAYS = 42; // 6 weeks
export const HALF_REFUND_MONTHS = 1;

export const CANCELLATION_POLICY_LINES = [
    'Cancel within 24 hours of our email confirming your payment for a full refund, as long as we sent it at least 7 days before check-in.',
    'After that, cancel at least 6 weeks before check-in for a full refund.',
    'Cancel at least 1 month before check-in for a 50% refund.',
    'Later than that, or if you don’t arrive, there is no refund.',
    'If we have to cancel, you get a full refund.',
];

export const CANCELLATION_POLICY_SHORT = 'Full refund for 24 hours after your booking is confirmed, or up to 6 weeks before check-in. 50% up to 1 month before.';

// Changing dates (Dec 2026): one free move, but it can't be used to get back
// more than cancelling would have paid that day.
export const DATE_CHANGE_LINES = [
    'You can move your stay to other free dates at the same property once, free of charge, if you ask at least 1 month before check-in.',
    'The new dates are charged at the price on our website on the day you ask. If they cost more, you pay the difference.',
    'If they cost less, we refund the difference if you could still cancel for a full refund on the day you ask. Otherwise the price stays the same.',
    'If you cancel after moving your stay, the refund depends on your new check-in date, but is never a bigger share than you would have got by cancelling on the day you asked to move.',
];

export const DATE_CHANGE_SHORT = 'Need other dates? You can move your stay once if you ask at least 1 month before check-in.';

// UTC midnight of a UK calendar day, so whole days can be counted
const ukMidnight = (date: Date) => new Date(`${ukDateKey(date)}T00:00:00Z`);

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

// Free cancellation just after booking, as on Airbnb (Dec 2026). It runs from
// the email confirming the first payment, when that's this long before check-in.
export const FREE_CANCEL_HOURS = 24;
export const FREE_CANCEL_MIN_DAYS = 7;

export interface RefundableBooking {
    startDate: Date | string;
    paidAt?: Date | string | null;
    // What it was before each move to other dates, oldest first
    dateChanges?: { askedOn: string; startDate: Date | string; paidAt?: Date | string | null }[] | null;
}

// Noon, so it's the same UK day all year
const noonOn = (dayKey: string) => new Date(`${dayKey}T12:00:00Z`);

/**
 * Whether the guest asked within 24 hours of the booking being confirmed. Hosts
 * record the day they asked, not the time, so all of the next day counts.
 */
export function inFreeCancelPeriod(booking: RefundableBooking, askedOn: string): boolean {
    const moves = booking.dateChanges ?? [];
    // Paying the difference for new dates doesn't start another 24 hours
    const paidMove = moves.findIndex((move) => move.paidAt);
    const confirmedAt = paidMove >= 0 ? moves[paidMove].paidAt : booking.paidAt;
    if (!confirmedAt) return false;
    const confirmed = ukMidnight(new Date(confirmedAt)).getTime();
    const checkIns = [...(paidMove >= 0 ? moves.slice(paidMove) : []), booking].map((stay) => new Date(stay.startDate).getTime());
    return ukMidnight(noonOn(askedOn)).getTime() <= confirmed + FREE_CANCEL_HOURS * 60 * 60 * 1000
        && Math.min(...checkIns) >= confirmed + FREE_CANCEL_MIN_DAYS * DAY_MS;
}

/**
 * The refund if the guest cancels. Moving to other dates never earns a bigger
 * share than cancelling on the day they asked to move would have.
 */
export function bookingRefund(booking: RefundableBooking, askedOn: string, paid: number): Refund {
    const moves = booking.dateChanges ?? [];
    const share = (stay: RefundableBooking, day: string) =>
        inFreeCancelPeriod(stay, day) ? 100 : guestCancellationRefund(new Date(stay.startDate), noonOn(day), paid).percent;
    const percent = Math.min(
        share(booking, askedOn),
        ...moves.map((move, i) => share({ ...move, dateChanges: moves.slice(0, i) }, move.askedOn)),
    ) as Refund['percent'];
    return { percent, amount: roundMoney((paid * percent) / 100) };
}

/** Whether a day the host typed can be the day a guest asked for something: a real day from when they booked to today. */
export function isAskedOnDay(value: string, bookedAt: Date, now = new Date()): boolean {
    const day = noonOn(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(day.getTime()) && day.toISOString().slice(0, 10) === value
        && value <= ukDateKey(now) && value >= ukDateKey(bookedAt);
}

interface CancellableBooking extends RefundableBooking {
    createdAt: Date;
    totalPrice: number;
    paymentStatus?: string | null;
    paidBefore?: number | null;
}

/**
 * What to record when a booking is cancelled, with the refund. `input` comes
 * from the host: who is cancelling, and the day the guest asked (today if not said).
 */
export function planCancellation(booking: CancellableBooking, input: { cancelledBy?: unknown; requestedOn?: unknown }, now = new Date()) {
    const paid = roundMoney(amountPaid(booking));
    const hasPaid = booking.paymentStatus === 'PAID' || paid > 0;
    // Moved to dearer dates and the difference never came: only what they paid counts
    const settled = paid > 0 ? { paymentStatus: 'PAID', totalPrice: paid } : {};

    if (input.cancelledBy !== 'guest') {
        if (hasPaid && input.cancelledBy !== 'host') {
            return { ok: false as const, error: 'Say whether the guest asked to cancel or you are cancelling' };
        }
        return { ok: true as const, cancellation: { cancelledBy: 'host', cancelRequestedOn: null, refundAmount: hasPaid ? paid : null, ...settled } };
    }

    const askedOn = typeof input.requestedOn === 'string' ? input.requestedOn : ukDateKey(now);
    if (!isAskedOnDay(askedOn, booking.createdAt, now)) {
        return { ok: false as const, error: 'Choose the day the guest asked to cancel, between the day they booked and today' };
    }
    const refundAmount = hasPaid ? bookingRefund(booking, askedOn, paid).amount : null;
    return { ok: true as const, cancellation: { cancelledBy: 'guest', cancelRequestedOn: askedOn, refundAmount, ...settled } };
}
