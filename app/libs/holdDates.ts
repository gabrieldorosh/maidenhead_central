import { Prisma } from '@prisma/client';

import { overlappingReservations } from './bookingRules';
import { notSyncedReservationWhere } from './reservationSource';

export class DatesTakenError extends Error {}

/**
 * Makes two changes to one home's calendar take turns. MongoDB doesn't notice
 * two transactions that only read the same dates, but it does notice two that
 * write the same document, so everything that adds dates writes to the home first.
 */
export const lockCalendar = (tx: Prisma.TransactionClient, listingId: string) =>
    tx.listing.update({ where: { id: listingId }, data: { bookingLockedAt: new Date() }, select: { id: true, userId: true } });

/**
 * Locks the home's calendar, then throws DatesTakenError if any of the nights
 * are taken. Every new or moved stay goes through here, so a night can't be
 * sold twice. `except` is the reservation being moved.
 */
export async function holdDates(tx: Prisma.TransactionClient, listingId: string, stay: { startDate: Date; endDate: Date; websiteOnly?: boolean }, except?: string) {
    const listing = await lockCalendar(tx, listingId);
    const clash = await tx.reservation.findFirst({
        where: {
            ...overlappingReservations(listingId, stay.startDate, stay.endDate),
            // A website-only block may cover dates taken on Airbnb
            ...(stay.websiteOnly && notSyncedReservationWhere),
            ...(except && { NOT: { id: except } }),
        },
        select: { id: true },
    });
    if (clash) throw new DatesTakenError();
    return listing;
}

/** Whether a transaction failed because another one changed the same thing first. */
export const isWriteConflict = (error: unknown) => (error as { code?: string } | null)?.code === 'P2034';
