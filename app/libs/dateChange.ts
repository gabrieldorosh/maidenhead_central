import { bookingRefund, isAskedOnDay } from './cancellation';
import { ListingDiscount } from './discounts';
import { DEFAULT_MIN_STAY, toStayDate } from './bookingRules';
import { ukDateKey } from './checkIn';
import { ChosenExtra } from './extras';
import { roundMoney } from './money';
import { amountPaid } from './payments';
import { GuestPricing, nightlyPriceFor, quoteStay, StayQuote } from './pricing';
import { stayDayKey } from './hostBookings';

// Moving an accepted booking to other dates. The rule guests see is
// DATE_CHANGE_LINES in cancellation.ts. Hosts may agree to more (a second
// move, or a late one), so those are pointed out rather than refused; the
// limit on later refunds always applies.

const DAY_MS = 24 * 60 * 60 * 1000;

interface Booking {
    startDate: Date;
    endDate: Date;
    nights: number;
    guestCount: number;
    totalPrice: number;
    paymentStatus?: string | null;
    paidBefore?: number | null;
    paidAt?: Date | null;
    extras?: ChosenExtra[] | null;
    dateChanges?: { askedOn: string; startDate: Date; paidAt?: Date | null }[] | null;
    createdAt: Date;
}

interface Home extends GuestPricing {
    minStay?: number | null;
    discounts?: ListingDiscount[] | null;
    cleaningFee?: number | null;
}

export interface DateChangePlan {
    startDate: Date;
    endDate: Date;
    nights: number;
    askedOn: string;
    quote: StayQuote; // the new dates at today's prices
    totalPrice: number; // what the booking costs from now on
    alreadyPaid: number;
    due: number; // left to pay
    refund: number; // to give back now
    maxRefundPercent: 0 | 50 | 100; // the most a later cancellation can give back
    late: boolean; // asked less than 1 month before check-in
    movedBefore: boolean;
}

type Result = { ok: true; plan: DateChangePlan } | { ok: false; error: string };

export function planDateChange(
    booking: Booking,
    home: Home,
    input: { startDate: unknown; endDate: unknown; askedOn: unknown },
    now = new Date()
): Result {
    const today = ukDateKey(now);
    if (stayDayKey(booking.startDate) <= today) return { ok: false, error: "This stay has already started, so its dates can't be changed" };

    const startDate = typeof input.startDate === 'string' ? toStayDate(input.startDate) : null;
    const endDate = typeof input.endDate === 'string' ? toStayDate(input.endDate) : null;
    if (!startDate || !endDate) return { ok: false, error: 'Choose the new check-in and check-out dates' };
    if (stayDayKey(startDate) < today) return { ok: false, error: 'Check-in date is in the past' };
    const nights = Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS);
    if (nights < 1) return { ok: false, error: 'Check-out must be after check-in' };
    if (nights > 365) return { ok: false, error: 'Stays can be up to a year' };
    // A booking made before the minimum went up can keep its length
    const minStay = Math.min(home.minStay || DEFAULT_MIN_STAY, booking.nights);
    if (nights < minStay) return { ok: false, error: `Minimum stay is ${minStay} nights` };
    if (stayDayKey(startDate) === stayDayKey(booking.startDate) && stayDayKey(endDate) === stayDayKey(booking.endDate)) {
        return { ok: false, error: 'These are the dates already booked' };
    }

    const askedOn = input.askedOn ?? today;
    if (typeof askedOn !== 'string' || !isAskedOnDay(askedOn, booking.createdAt, now)) {
        return { ok: false, error: 'Choose the day the guest asked, between the day they booked and today' };
    }

    const quote = quoteStay(nights, nightlyPriceFor(home, booking.guestCount).nightlyPrice, {
        discounts: home.discounts,
        checkIn: stayDayKey(startDate),
        cleaningFee: home.cleaningFee,
        // The extras they chose, at the price they chose them
        extras: (booking.extras ?? []).map((extra) => ({
            ...extra,
            amount: roundMoney(extra.per === 'night' ? extra.price * nights : extra.price),
        })),
    });

    const alreadyPaid = roundMoney(amountPaid(booking));
    const { percent: maxRefundPercent } = bookingRefund(booking, askedOn, alreadyPaid);
    // Cheaper dates are only refunded while cancelling would be refunded in
    // full; otherwise a move to a short stay would beat the cancellation policy
    const refund = maxRefundPercent === 100 ? roundMoney(Math.max(0, alreadyPaid - quote.total)) : 0;
    const totalPrice = refund > 0 ? quote.total : Math.max(quote.total, alreadyPaid);

    return {
        ok: true,
        plan: {
            startDate, endDate, nights, askedOn, quote, totalPrice, alreadyPaid,
            due: roundMoney(totalPrice - (alreadyPaid - refund)),
            refund, maxRefundPercent,
            late: maxRefundPercent === 0,
            movedBefore: !!booking.dateChanges?.length,
        },
    };
}

/** "Fri 5 Mar – Mon 8 Mar 2027", for stay dates */
export function shortStayDates(start: Date, end: Date): string {
    const part = (date: Date, year: boolean) => new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' as const } : {}),
    }).format(date).replace(',', '');
    return `${part(start, start.getUTCFullYear() !== end.getUTCFullYear())} – ${part(end, true)}`;
}
