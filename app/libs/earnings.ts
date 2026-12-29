// Earnings overview (#79): revenue, the 5.5% service fee (#56) and cleaner pay
// (#81). Other expenses (#82) aren't tracked yet. Pure, so it can be tested without a database.
import { roundMoney } from './money';
import { monthDays } from './reservationCalendar';
import { stayDayKey } from './ukTime';
import { ReservationKind, reservationKind } from './reservationSource';

// Service fee (#56): 5.5% of website bookings only, decided 18 Dec 2026
export const SERVICE_FEE_RATE = 0.055;

export interface EarningsReservation {
    id: string;
    listingId: string;
    startDate: string | Date;
    endDate: string | Date;
    totalPrice: number;
    source?: string | null;
    isBlock?: boolean | null;
}

export interface EarningsRequest {
    reservationId: string | null;
    paymentStatus: string | null;
    paidBefore?: number | null; // paid so far, when the dates moved and there's more to pay
}

// A booking cancelled after the guest paid, where the policy lets the host keep some of it
export interface CancelledPayment {
    listingId: string;
    startDate: string | Date;
    totalPrice: number;
    refundAmount: number | null;
}

export interface MonthEarnings {
    month: number; // 0-11
    revenue: { website: number; manual: number; total: number };
    // Website bookings by payment state (by check-in month)
    paid: number;
    kept: number; // from cancelled bookings, included in paid and website revenue
    awaiting: number;
    bookings: number; // stays checking in this month, not counting blocks
    nights: Record<Exclude<ReservationKind, 'blocked'>, number>;
    blockedNights: number;
    availableNights: number; // homes × days, minus blocked nights
    occupancy: number; // 0-1, booked nights / available nights
    cleans: number; // check-outs this month, not counting blocks
    cleanerPay: number; // cleans allocated to a cleaner, in the month of the clean
    serviceFee: number; // SERVICE_FEE_RATE of website revenue
}

export interface YearEarnings {
    year: number;
    months: MonthEarnings[];
    totals: Omit<MonthEarnings, 'month'>;
}

const emptyMonth = (month: number): MonthEarnings => ({
    month,
    revenue: { website: 0, manual: 0, total: 0 },
    paid: 0,
    kept: 0,
    awaiting: 0,
    bookings: 0,
    nights: { website: 0, airbnb: 0, manual: 0 },
    blockedNights: 0,
    availableNights: 0,
    occupancy: 0,
    cleans: 0,
    cleanerPay: 0,
    serviceFee: 0,
});



/**
 * Money is counted in the month of check-in (how bookings are usually
 * reported); nights and occupancy in the month each night falls in.
 * Airbnb stays come from the calendar feed, which has no prices, so they
 * count towards nights and occupancy but not revenue.
 */
export function computeEarnings({
    year,
    listingIds,
    reservations,
    requests,
    cancelled = [],
    cleanPay = [],
    serviceFeeRate = SERVICE_FEE_RATE,
}: {
    year: number;
    listingIds: string[];
    reservations: EarningsReservation[];
    requests: EarningsRequest[];
    cancelled?: CancelledPayment[];
    cleanPay?: { date: string; pay: number }[]; // date: YYYY-MM-DD
    serviceFeeRate?: number;
}): YearEarnings {
    const homes = new Set(listingIds);
    const paymentByReservation = new Map(
        requests.filter((r) => r.reservationId).map((r) => [r.reservationId!, r])
    );
    const months = Array.from({ length: 12 }, (_, m) => emptyMonth(m));
    const yearKey = String(year);

    // A home can be blocked on a night that is also booked (Airbnb blocks dates
    // it sees booked here), or blocked twice: count each blocked night once
    const bookedNights = new Set<string>();
    const blockedNights = new Set<string>();

    for (const reservation of reservations) {
        if (!homes.has(reservation.listingId)) continue;
        const kind = reservationKind(reservation);
        const start = stayDayKey(reservation.startDate);
        const end = stayDayKey(reservation.endDate);
        if (start >= end) continue;

        // Nights, in the month each falls in
        for (let day = start; day < end; day = nextDay(day)) {
            if (!day.startsWith(yearKey)) continue;
            const night = `${day} ${reservation.listingId}`;
            if (kind === 'blocked') {
                blockedNights.add(night);
            } else {
                bookedNights.add(night);
                months[Number(day.slice(5, 7)) - 1].nights[kind]++;
            }
        }

        if (kind === 'blocked') continue;

        // Check-out day: a clean
        if (end.startsWith(yearKey)) {
            months[Number(end.slice(5, 7)) - 1].cleans++;
        }

        // Money and bookings, in the check-in month
        if (!start.startsWith(yearKey)) continue;
        const m = months[Number(start.slice(5, 7)) - 1];
        m.bookings++;
        if (kind === 'website') {
            const payment = paymentByReservation.get(reservation.id);
            m.revenue.website += reservation.totalPrice;
            if (payment?.paymentStatus === 'PAID') m.paid += reservation.totalPrice;
            else if (payment) {
                m.paid += payment.paidBefore ?? 0;
                m.awaiting += roundMoney(reservation.totalPrice - (payment.paidBefore ?? 0));
            }
        } else if (kind === 'manual') {
            m.revenue.manual += reservation.totalPrice;
        }
    }

    for (const night of blockedNights) {
        if (!bookedNights.has(night)) months[Number(night.slice(5, 7)) - 1].blockedNights++;
    }

    // Money kept from cancelled bookings, in the month they would have checked
    // in. Cancelled before refunds were recorded: unknown, so left out.
    for (const booking of cancelled) {
        const start = stayDayKey(booking.startDate);
        if (!homes.has(booking.listingId) || !start.startsWith(yearKey) || booking.refundAmount === null) continue;
        const kept = roundMoney(booking.totalPrice - booking.refundAmount);
        const m = months[Number(start.slice(5, 7)) - 1];
        m.kept += kept;
        m.paid += kept;
        m.revenue.website += kept;
    }

    for (const { date, pay } of cleanPay) {
        if (date.startsWith(yearKey)) months[Number(date.slice(5, 7)) - 1].cleanerPay += pay;
    }

    for (const m of months) {
        const days = monthDays(year, m.month).length;
        m.revenue.total = m.revenue.website + m.revenue.manual;
        m.availableNights = Math.max(0, days * homes.size - m.blockedNights);
        const booked = m.nights.website + m.nights.airbnb + m.nights.manual;
        m.occupancy = m.availableNights ? Math.min(1, booked / m.availableNights) : 0;
        m.cleanerPay = roundMoney(m.cleanerPay);
        m.serviceFee = roundMoney(m.revenue.website * serviceFeeRate);
    }

    const totals = months.reduce((sum, m) => {
        sum.revenue.website += m.revenue.website;
        sum.revenue.manual += m.revenue.manual;
        sum.revenue.total += m.revenue.total;
        sum.paid += m.paid;
        sum.kept += m.kept;
        sum.awaiting += m.awaiting;
        sum.bookings += m.bookings;
        sum.nights.website += m.nights.website;
        sum.nights.airbnb += m.nights.airbnb;
        sum.nights.manual += m.nights.manual;
        sum.blockedNights += m.blockedNights;
        sum.availableNights += m.availableNights;
        sum.cleans += m.cleans;
        sum.cleanerPay = roundMoney(sum.cleanerPay + m.cleanerPay);
        sum.serviceFee = roundMoney(sum.serviceFee + m.serviceFee);
        return sum;
    }, emptyMonth(0) as MonthEarnings);
    const bookedTotal = totals.nights.website + totals.nights.airbnb + totals.nights.manual;
    totals.occupancy = totals.availableNights ? Math.min(1, bookedTotal / totals.availableNights) : 0;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { month: _unused, ...yearTotals } = totals;

    return { year, months, totals: yearTotals };
}

function nextDay(key: string): string {
    return new Date(Date.parse(`${key}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
