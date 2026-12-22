// Host reservation calendar (#48): one row per home, one column per day of a
// month, with each booked night marked by where the booking came from.
// Pure, so it can be tested without a browser.
import { RESERVATION_KIND_LABEL, ReservationKind, reservationKind } from './reservationSource';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CalendarReservation {
    id: string;
    listingId: string;
    startDate: string | Date;
    endDate: string | Date;
    totalPrice: number;
    source?: string | null;
    isBlock?: boolean | null;
    guestName?: string | null;
}

export interface CalendarStay {
    id: string;
    kind: ReservationKind;
    label: string;
    // First night shown in this month (where the label goes)
    isFirstShown: boolean;
    // Last night of the stay (the next day is check-out)
    isLastNight: boolean;
    nights: number;
    // Nights of this stay shown in this month from here on (for sizing the label)
    shownNights: number;
}

export interface CalendarCell {
    date: string; // YYYY-MM-DD
    stay: CalendarStay | null;
}

export interface CalendarRow {
    listingId: string;
    title: string;
    cells: CalendarCell[];
    bookedNights: number;
}

/**
 * The calendar day of a stored stay date. Stay dates are UTC midnight, or the
 * guest's local midnight on older bookings; rounding to the nearest UTC
 * midnight gives the right day for both.
 */
export function stayDayKey(value: string | Date): string {
    const time = new Date(value).getTime();
    return new Date(Math.round(time / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
}

// Every day of the month as YYYY-MM-DD. `month` is 0-11.
export function monthDays(year: number, month: number): string[] {
    const days: string[] = [];
    for (let d = new Date(Date.UTC(year, month, 1)); d.getUTCMonth() === month; d = new Date(d.getTime() + DAY_MS)) {
        days.push(d.toISOString().slice(0, 10));
    }
    return days;
}

export function addMonths(year: number, month: number, delta: number): { year: number; month: number } {
    const d = new Date(Date.UTC(year, month + delta, 1));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
}

function stayLabel(reservation: CalendarReservation, kind: ReservationKind): string {
    if (kind === 'manual' && reservation.guestName) return reservation.guestName;
    return RESERVATION_KIND_LABEL[kind];
}

export function buildCalendarRows(
    listings: { id: string; title: string }[],
    reservations: CalendarReservation[],
    year: number,
    month: number
): CalendarRow[] {
    const days = monthDays(year, month);

    return listings.map((listing) => {
        const stays = reservations
            .filter((r) => r.listingId === listing.id)
            .map((r) => ({ r, start: stayDayKey(r.startDate), end: stayDayKey(r.endDate) }))
            .filter(({ start, end }) => start < end);

        let previousId: string | null = null;
        let bookedNights = 0;
        const cells = days.map((date) => {
            // Nights run from check-in up to, not including, check-out
            const matches = stays.filter(({ start, end }) => start <= date && date < end);
            // Airbnb also blocks dates booked here: show the stay, not the block
            const match = matches.find(({ r }) => reservationKind(r) !== 'blocked') ?? matches[0];
            if (!match) {
                previousId = null;
                return { date, stay: null };
            }
            bookedNights++;
            const kind = reservationKind(match.r);
            const nextDay = new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);
            const stay: CalendarStay = {
                id: match.r.id,
                kind,
                label: stayLabel(match.r, kind),
                isFirstShown: previousId !== match.r.id,
                isLastNight: nextDay === match.end,
                nights: Math.round((Date.parse(match.end) - Date.parse(match.start)) / DAY_MS),
                shownNights: days.filter((d) => d >= date && d < match.end).length,
            };
            previousId = match.r.id;
            return { date, stay };
        });

        return { listingId: listing.id, title: listing.title, cells, bookedNights };
    });
}
