// How bookings are going, beyond the month by month figures in earnings.ts.
// Pure, so it can be tested without a database.
import type { EarningsReservation } from './earnings';
import { reservationKind } from './reservationSource';
import type { StatsRequest } from './requestStats';
import { CountRow, weekdayOf, weekdayRows } from './trends';
import { addDaysToKey, DAY_MS, stayDayKey, ukDateKey } from './ukTime';

export interface TimedRequest extends StatsRequest {
    startDate: string | Date;
    answeredAt: string | Date | null; // when it was accepted or declined
    guestEmail: string;
    guestCount: number;
}

// Null where there's nothing to work a figure out from yet
export interface BookingStats {
    averageNight: number | null; // pounds, cleaning and extras included; not Airbnb, which has no prices
    averageStay: number | null; // nights
    bookedAhead: number | null; // days from request to check-in, for the middle booking
    replyHours: number | null; // hours to answer, for the middle request
    cancelledShare: number | null; // of accepted requests, 0-1
    returningShare: number | null; // of accepted requests, from guests accepted before, 0-1
    // How many bookings of each kind
    lengths: CountRow[];
    ahead: CountRow[];
    groups: CountRow[];
    arrivals: CountRow[]; // by day of the week
    nightsByDay: CountRow[];
}

// "from" is the smallest number in each group
const LENGTHS = [{ from: 1, label: '1 or 2 nights' }, { from: 3, label: '3 or 4 nights' }, { from: 5, label: '5 to 7 nights' }, { from: 8, label: '8 to 28 nights' }, { from: 29, label: 'Over 4 weeks' }];
const AHEAD = [{ from: 0, label: 'Under a week' }, { from: 7, label: '1 to 4 weeks' }, { from: 29, label: '1 to 3 months' }, { from: 92, label: 'Over 3 months' }];
const GROUPS = [{ from: 1, label: '1 or 2 guests' }, { from: 3, label: '3 or 4 guests' }, { from: 5, label: '5 or 6 guests' }, { from: 7, label: '7 or more guests' }];

const group = (values: number[], groups: { from: number; label: string }[]): CountRow[] => groups.map(({ from, label }, i) => ({
    label, count: values.filter((value) => value >= from && value < (groups[i + 1]?.from ?? Infinity)).length,
}))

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

    const lengths: number[] = [], arrivals = Array(7).fill(0), nightsByDay = Array(7).fill(0);
    let nights = 0, pricedNights = 0, revenue = 0;
    for (const reservation of reservations) {
        const start = stayDayKey(reservation.startDate);
        const length = daysBetween(start, stayDayKey(reservation.endDate));
        const kind = reservationKind(reservation);
        if (!listingIds.includes(reservation.listingId) || kind === 'blocked' || !inYear(start) || length < 1) continue;
        lengths.push(length);
        nights += length;
        arrivals[weekdayOf(start)]++;
        for (let i = 0; i < length; i++) nightsByDay[(weekdayOf(start) + i) % 7]++;
        if (kind !== 'airbnb' && reservation.totalPrice > 0) {
            pricedNights += length;
            revenue += reservation.totalPrice;
        }
    }

    const sent = requests.filter((r) => listingIds.includes(r.listingId) && inYear(ukDateKey(new Date(r.createdAt))));
    const wasAccepted = (r: TimedRequest) => r.status === 'ACCEPTED' || (r.status === 'CANCELLED' && !!r.paymentStatus);
    const accepted = sent.filter(wasAccepted);
    const email = (r: TimedRequest) => r.guestEmail.trim().toLowerCase();
    const time = (r: TimedRequest) => new Date(r.createdAt).getTime();
    // Their first accepted request, whichever home and year it was for
    const firstAccepted = new Map<string, number>();
    for (const r of requests.filter(wasAccepted)) firstAccepted.set(email(r), Math.min(firstAccepted.get(email(r)) ?? Infinity, time(r)));
    const ahead = accepted.map((r) => Math.max(0, daysBetween(ukDateKey(new Date(r.createdAt)), stayDayKey(r.startDate))));

    return {
        averageNight: pricedNights ? revenue / pricedNights : null,
        averageStay: lengths.length ? nights / lengths.length : null,
bookedAhead: median(ahead),
        replyHours: median(sent.filter((r) => r.answeredAt).map((r) =>
            Math.max(0, (new Date(r.answeredAt!).getTime() - new Date(r.createdAt).getTime()) / 3_600_000))),
        cancelledShare: accepted.length ? accepted.filter((r) => r.status === 'CANCELLED').length / accepted.length : null,
        returningShare: accepted.length ? accepted.filter((r) => time(r) > firstAccepted.get(email(r))!).length / accepted.length : null,
        lengths: group(lengths, LENGTHS),
        ahead: group(ahead, AHEAD),
        groups: group(accepted.map((r) => r.guestCount), GROUPS),
        arrivals: weekdayRows(arrivals),
        nightsByDay: weekdayRows(nightsByDay),
    };
}

/** Nights booked so far from tonight, and how many could be: blocked nights don't count. */
export function computeUpcoming(today: string, days: number, listingIds: string[], reservations: EarningsReservation[]) {
    const end = addDaysToKey(today, days);
    const booked = new Set<string>(), blocked = new Set<string>();
    for (const reservation of reservations) {
        if (!listingIds.includes(reservation.listingId)) continue;
        const nights = reservationKind(reservation) === 'blocked' ? blocked : booked;
        const last = stayDayKey(reservation.endDate);
        for (let day = stayDayKey(reservation.startDate); day < last && day < end; day = addDaysToKey(day, 1)) {
            if (day >= today) nights.add(`${day} ${reservation.listingId}`);
        }
    }
    const closed = [...blocked].filter((night) => !booked.has(night)).length;
    return { days, booked: booked.size, available: days * listingIds.length - closed };
}
