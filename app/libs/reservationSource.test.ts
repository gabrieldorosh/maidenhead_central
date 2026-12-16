import { describe, expect, it } from 'vitest';

import { isSyncedReservation, RESERVATION_SOURCE, syncedReservationWhere } from './reservationSource';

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
