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

type Stay = { startDate: Date; endDate: Date; websiteOnly?: boolean };

/** Throws DatesTakenError if any of the nights are taken. `except` is the reservation being moved. */
export async function checkFree(db: Prisma.TransactionClient, listingId: string, stay: Stay, except?: string) {
    const clash = await db.reservation.findFirst({
        where: {
            ...overlappingReservations(listingId, stay.startDate, stay.endDate),
            // A website-only block may cover dates taken on Airbnb
            ...(stay.websiteOnly && notSyncedReservationWhere),
            ...(except && { NOT: { id: except } }),
        },
        select: { id: true },
    });
    if (clash) throw new DatesTakenError();
}

/**
 * Locks the home's calendar, then checks the nights are free. Every new or
 * moved stay goes through here, so a night can't be sold twice.
 */
export async function holdDates(tx: Prisma.TransactionClient, listingId: string, stay: Stay, except?: string) {
    const listing = await lockCalendar(tx, listingId);
    await checkFree(tx, listingId, stay, except);
    return listing;
}

/** Whether a transaction failed because another one changed the same thing first. */
export const isWriteConflict = (error: unknown) => (error as { code?: string } | null)?.code === 'P2034';
