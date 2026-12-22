import { Prisma } from '@prisma/client';

// Where a reservation came from. Stored on Reservation.source.
export const RESERVATION_SOURCE = {
    WEBSITE: 'website',
    ICAL: 'ical',
    // Booked by phone, email or a returning guest, entered by an admin (#49)
    MANUAL: 'manual',
    // Dates closed by an admin: owner stays, maintenance and so on (#46)
    BLOCKED: 'blocked',
} as const;

// Reservations an admin adds by hand, and can remove by hand
export const HAND_ADDED_SOURCES: string[] = [RESERVATION_SOURCE.MANUAL, RESERVATION_SOURCE.BLOCKED];

type ReservationLike = {
    source?: string | null;
    totalPrice: number;
    isBlock?: boolean | null;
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

export type ReservationKind = 'airbnb' | 'website' | 'manual' | 'blocked';

export function reservationKind(reservation: ReservationLike): ReservationKind {
    if (reservation.source === RESERVATION_SOURCE.MANUAL) return 'manual';
    if (reservation.source === RESERVATION_SOURCE.BLOCKED || reservation.isBlock) return 'blocked';
    return isSyncedReservation(reservation) ? 'airbnb' : 'website';
}

export const RESERVATION_KIND_LABEL: Record<ReservationKind, string> = {
    airbnb: 'Airbnb',
    website: 'Website',
    manual: 'Booked directly',
    blocked: 'Blocked',
};

// Prisma filter matching the same reservations as isSyncedReservation.
export const syncedReservationWhere = {
    OR: [
        { source: RESERVATION_SOURCE.ICAL },
        { source: { isSet: false }, totalPrice: 0 },
        { source: null, totalPrice: 0 },
    ],
};

// Everything that isn't imported: what this site exports back to Airbnb, so
// website bookings, manual bookings and blocks all close the dates there.
export const notSyncedReservationWhere: Prisma.ReservationWhereInput = {
    OR: [
        { source: { in: [RESERVATION_SOURCE.WEBSITE, ...HAND_ADDED_SOURCES] } },
        { source: { isSet: false }, totalPrice: { gt: 0 } },
        { source: null, totalPrice: { gt: 0 } },
    ],
};

// Real stays only: not dates closed here or on Airbnb. Spelled out because on
// MongoDB a plain "not" filter skips documents without the field.
export const guestStayWhere: Prisma.ReservationWhereInput = {
    AND: [
        { OR: [{ source: { not: RESERVATION_SOURCE.BLOCKED } }, { source: { isSet: false } }, { source: null }] },
        { OR: [{ isBlock: false }, { isBlock: { isSet: false } }, { isBlock: null }] },
    ],
};
