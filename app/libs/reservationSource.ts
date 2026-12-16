// Where a reservation came from. Stored on Reservation.source.
export const RESERVATION_SOURCE = {
    WEBSITE: 'website',
    ICAL: 'ical',
} as const;

type ReservationLike = {
    source?: string | null;
    totalPrice: number;
};

// True for reservations imported from an external calendar (e.g. Airbnb iCal).
// Reservations created before `source` existed have no source; for those the
// old marker (totalPrice 0) still applies until the next sync tags them.
export function isSyncedReservation(reservation: ReservationLike): boolean {
    if (reservation.source) {
        return reservation.source === RESERVATION_SOURCE.ICAL;
    }
    return reservation.totalPrice === 0;
}

// Prisma filter matching the same reservations as isSyncedReservation.
export const syncedReservationWhere = {
    OR: [
        { source: RESERVATION_SOURCE.ICAL },
        { source: { isSet: false }, totalPrice: 0 },
        { source: null, totalPrice: 0 },
    ],
};
