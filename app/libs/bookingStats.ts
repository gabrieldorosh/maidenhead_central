// How bookings are going, beyond the month by month figures in earnings.ts.
// Pure, so it can be tested without a database.
import type { EarningsReservation } from './earnings';
import { reservationKind } from './reservationSource';
import type { StatsRequest } from './requestStats';
import { DAY_MS, stayDayKey, ukDateKey } from './ukTime';

export interface TimedRequest extends StatsRequest {
    startDate: string | Date;
    answeredAt: string | Date | null; // when it was accepted or declined
}

// Null where there's nothing to work a figure out from yet
export interface BookingStats {
    averageNight: number | null; // pounds, cleaning and extras included; not Airbnb, which has no prices
    averageStay: number | null; // nights
    bookedAhead: number | null; // days from request to check-in, for the middle booking
    replyHours: number | null; // hours to answer, for the middle request
    cancelledShare: number | null; // of accepted requests, 0-1
}

// The middle value, so one unusual booking doesn't move it
function median(values: number[]): number | null {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Stays count in the year of check-in, and requests in the year they were sent. */
export function computeBookingStats(
    year: number, listingIds: string[], reservations: EarningsReservation[], requests: TimedRequest[],
): BookingStats {
    const inYear = (key: string) => key.startsWith(`${year}-`);

    let stays = 0, nights = 0, pricedNights = 0, revenue = 0;
    for (const reservation of reservations) {
        const start = stayDayKey(reservation.startDate);
        const length = daysBetween(start, stayDayKey(reservation.endDate));
        const kind = reservationKind(reservation);
        if (!listingIds.includes(reservation.listingId) || kind === 'blocked' || !inYear(start) || length < 1) continue;
        stays++;
        nights += length;
        if (kind !== 'airbnb' && reservation.totalPrice > 0) {
            pricedNights += length;
            revenue += reservation.totalPrice;
        }
    }

    const sent = requests.filter((r) => listingIds.includes(r.listingId) && inYear(ukDateKey(new Date(r.createdAt))));
    const accepted = sent.filter((r) => r.status === 'ACCEPTED' || (r.status === 'CANCELLED' && r.paymentStatus));

    return {
        averageNight: pricedNights ? revenue / pricedNights : null,
        averageStay: stays ? nights / stays : null,
        bookedAhead: median(accepted.map((r) => Math.max(0, daysBetween(ukDateKey(new Date(r.createdAt)), stayDayKey(r.startDate))))),
        replyHours: median(sent.filter((r) => r.answeredAt).map((r) =>
            Math.max(0, (new Date(r.answeredAt!).getTime() - new Date(r.createdAt).getTime()) / 3_600_000))),
        cancelledShare: accepted.length ? accepted.filter((r) => r.status === 'CANCELLED').length / accepted.length : null,
    };
}
