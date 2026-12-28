import { reservationKind, ReservationKind } from './reservationSource';

// One list of everything booked or asked for across the homes, for the host's
// Bookings page. Booking requests and reservations used to live on separate
// pages; an accepted request is the same stay as the website reservation it
// created, so it shows once, as the request (which has the guest, payment and
// door code).

const DAY_MS = 24 * 60 * 60 * 1000;

// A stored stay date as YYYY-MM-DD (rounds old local-midnight dates, see stayDates.ts)
export function stayDayKey(value: string | Date): string {
    const time = new Date(value).getTime();
    return new Date(Math.round(time / DAY_MS) * DAY_MS).toISOString().slice(0, 10);
}

export function ukToday(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(now);
}

// The earliest stored check-out that stayDayKey() counts as `today` or later
export function firstCheckOut(today: string): Date {
    return new Date(Date.parse(today) - DAY_MS / 2);
}

// How many stays groupHostBookings() would put under past
export function countPastStays(
    accepted: { reservationId: string | null }[],
    reservations: (Parameters<typeof reservationKind>[0] & { id: string })[],
): number {
    const linked = new Set(accepted.map((r) => r.reservationId).filter(Boolean));
    return accepted.length + reservations.filter((r) => reservationKind(r) !== 'blocked' && !linked.has(r.id)).length;
}

type RequestLike = {
    id: string;
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
    startDate: string;
    endDate: string;
    reservationId?: string | null;
    createdAt: string;
    decidedAt?: string | null;
    updatedAt?: string;
};

type ReservationLike = {
    id: string;
    startDate: string;
    endDate: string;
    source?: string | null;
    totalPrice: number;
};

export type HostBooking<R extends RequestLike, S extends ReservationLike> =
    | { type: 'request'; id: string; start: string; end: string; request: R }
    | { type: 'reservation'; id: string; start: string; end: string; kind: ReservationKind; reservation: S };

export interface HostBookingGroups<R extends RequestLike, S extends ReservationLike> {
    // Requests waiting for an answer, soonest check-in first
    waiting: R[];
    // Stays that haven't ended yet (including ones in progress), soonest first
    upcoming: HostBooking<R, S>[];
    // Stays that have ended, most recent first
    past: HostBooking<R, S>[];
    // Declined and cancelled requests, most recently decided first
    closed: R[];
}

export function groupHostBookings<R extends RequestLike, S extends ReservationLike>(
    requests: R[],
    reservations: S[],
    today: string,
): HostBookingGroups<R, S> {
    const byStart = (a: { start: string }, b: { start: string }) => a.start.localeCompare(b.start);
    const fromRequest = (request: R): HostBooking<R, S> => ({
        type: 'request', id: request.id, request,
        start: stayDayKey(request.startDate), end: stayDayKey(request.endDate),
    });

    const accepted = requests.filter((r) => r.status === 'ACCEPTED');
    const linked = new Set(accepted.map((r) => r.reservationId).filter(Boolean));

    const stays: HostBooking<R, S>[] = [
        ...accepted.map(fromRequest),
        ...reservations
            // Blocked dates aren't bookings: they show on the calendar
            .filter((r) => reservationKind(r) !== 'blocked' && !linked.has(r.id))
            .map((reservation): HostBooking<R, S> => ({
                type: 'reservation', id: reservation.id, reservation, kind: reservationKind(reservation),
                start: stayDayKey(reservation.startDate), end: stayDayKey(reservation.endDate),
            })),
    ];

    const decided = (r: R) => r.decidedAt || r.updatedAt || r.createdAt;

    return {
        waiting: requests
            .filter((r) => r.status === 'PENDING')
            .sort((a, b) => stayDayKey(a.startDate).localeCompare(stayDayKey(b.startDate))),
        // A stay is upcoming until check-out day has passed
        upcoming: stays.filter((s) => s.end >= today).sort(byStart),
        past: stays.filter((s) => s.end < today).sort((a, b) => byStart(b, a)),
        closed: requests
            .filter((r) => r.status === 'DECLINED' || r.status === 'CANCELLED')
            .sort((a, b) => decided(b).localeCompare(decided(a))),
    };
}

// What an accepted website booking still needs from the host
export type BookingTodo = 'payment' | 'door-code' | null;

export function bookingTodo(request: { status: string; paymentStatus?: string | null; hasDoorCode?: boolean }): BookingTodo {
    if (request.status !== 'ACCEPTED') return null;
    if (request.paymentStatus !== 'PAID') return 'payment';
    if (!request.hasDoorCode) return 'door-code';
    return null;
}
