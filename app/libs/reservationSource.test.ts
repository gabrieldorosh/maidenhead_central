import { describe, expect, it } from 'vitest';

import { isSyncedReservation, notSyncedReservationWhere, RESERVATION_SOURCE, reservationKind, syncedReservationWhere } from './reservationSource';

describe('isSyncedReservation', () => {
    it('uses source when present', () => {
        expect(isSyncedReservation({ source: RESERVATION_SOURCE.ICAL, totalPrice: 500 })).toBe(true);
        expect(isSyncedReservation({ source: RESERVATION_SOURCE.WEBSITE, totalPrice: 0 })).toBe(false);
    });

    it('falls back to totalPrice 0 for reservations saved before source existed', () => {
        expect(isSyncedReservation({ totalPrice: 0 })).toBe(true);
        expect(isSyncedReservation({ source: null, totalPrice: 0 })).toBe(true);
        expect(isSyncedReservation({ source: null, totalPrice: 300 })).toBe(false);
    });

    it('the database filter covers the same three cases', () => {
        expect(syncedReservationWhere.OR).toEqual(
            expect.arrayContaining([
                { source: RESERVATION_SOURCE.ICAL },
                { source: { isSet: false }, totalPrice: 0 },
                { source: null, totalPrice: 0 },
            ])
        );
    });
});

describe('reservationKind', () => {
    it('labels each kind of reservation', () => {
        expect(reservationKind({ source: 'ical', totalPrice: 0 })).toBe('airbnb');
        expect(reservationKind({ totalPrice: 0 })).toBe('airbnb');
        expect(reservationKind({ source: 'website', totalPrice: 300 })).toBe('website');
        expect(reservationKind({ totalPrice: 300 })).toBe('website');
        expect(reservationKind({ source: 'manual', totalPrice: 0 })).toBe('manual');
        expect(reservationKind({ source: 'blocked', totalPrice: 0 })).toBe('blocked');
    });

    it('never treats manual bookings or blocks as synced, even at £0', () => {
        expect(isSyncedReservation({ source: 'manual', totalPrice: 0 })).toBe(false);
        expect(isSyncedReservation({ source: 'blocked', totalPrice: 0 })).toBe(false);
    });
});

describe('notSyncedReservationWhere', () => {
    it('exports website, manual and blocked reservations, and old priced ones', () => {
        expect(notSyncedReservationWhere.OR).toEqual([
            { source: { in: ['website', 'manual', 'blocked'] } },
            { source: { isSet: false }, totalPrice: { gt: 0 } },
            { source: null, totalPrice: { gt: 0 } },
        ]);
    });
});
