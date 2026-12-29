import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { HAND_ADDED_SOURCES, notSyncedReservationWhere } from '@/app/libs/reservationSource';
import { overlappingReservations } from '@/app/libs/bookingRules';
import { validateManualEntry } from '@/app/libs/manualReservation';

class ClashError extends Error {}
class NotFoundError extends Error {}

const SELECT = { id: true, source: true, startDate: true, endDate: true, totalPrice: true, guestName: true, note: true, websiteOnly: true } as const;

/** Admins change the dates or details of a manual booking or blocked dates. */
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ listingId?: string; reservationId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId, reservationId } = await params;
    if (!isObjectId(listingId) || !isObjectId(reservationId)) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const result = validateManualEntry(body && typeof body === 'object' ? body : {});
    if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const entry = result.entry;

    try {
        const updated = await prisma.$transaction(async (tx) => {
            const existing = await tx.reservation.findFirst({
                where: { id: reservationId, listingId, source: { in: HAND_ADDED_SOURCES } },
                select: { id: true },
            });
            if (!existing) throw new NotFoundError();

            // Same lock as adding dates or accepting a request
            await tx.listing.update({ where: { id: listingId }, data: { bookingLockedAt: new Date() }, select: { id: true } });

            const clash = await tx.reservation.findFirst({
                where: {
                    ...overlappingReservations(listingId!, entry.startDate, entry.endDate),
                    // A website-only block may cover dates taken on Airbnb
                    ...(entry.websiteOnly ? notSyncedReservationWhere : {}),
                    NOT: { id: reservationId },
                },
                select: { id: true },
            });
            if (clash) throw new ClashError();

            return tx.reservation.update({
                where: { id: reservationId },
                data: {
                    startDate: entry.startDate,
                    endDate: entry.endDate,
                    totalPrice: entry.totalPrice,
                    source: entry.source,
                    guestName: entry.guestName,
                    note: entry.note,
                    websiteOnly: entry.websiteOnly,
                },
                select: SELECT,
            });
        });
        return NextResponse.json(updated);
    } catch (error: unknown) {
        if (error instanceof NotFoundError) return NextResponse.json({ error: 'Not found' }, { status: 404 });
        if (error instanceof ClashError) {
            return NextResponse.json(
                { error: 'Some of those dates are already booked or blocked. Check Reservations.' },
                { status: 409 }
            );
        }
        if ((error as { code?: string })?.code === 'P2034') {
            return NextResponse.json({ error: 'Someone else just changed this calendar. Try again.' }, { status: 409 });
        }
        console.error('Failed to update blocked dates:', error);
        return NextResponse.json({ error: "Couldn't save those dates. Try again." }, { status: 500 });
    }
}

const isObjectId = (value?: string) => !!value && /^[a-f0-9]{24}$/i.test(value);

/** Admins remove a manual booking or blocked dates. Other reservations are untouched. */
export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ listingId?: string; reservationId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId, reservationId } = await params;
    if (!isObjectId(listingId) || !isObjectId(reservationId)) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const { count } = await prisma.reservation.deleteMany({
        where: { id: reservationId, listingId, source: { in: HAND_ADDED_SOURCES } },
    });
    if (count === 0) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
}
