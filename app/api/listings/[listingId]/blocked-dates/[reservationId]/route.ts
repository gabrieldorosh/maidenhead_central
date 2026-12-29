import { NextResponse } from 'next/server';

import { requireAdminFor } from '@/app/libs/admin';
import { holdDates } from '@/app/libs/holdDates';
import prisma from '@/app/libs/prismadb';
import { HAND_ADDED_SOURCES } from '@/app/libs/reservationSource';
import { ENTRY_FIELDS, readEntry, saveFailed } from '../entries';

type Context = { params: Promise<{ listingId: string; reservationId: string }> };

// Only dates added by hand: website and Airbnb bookings can't be changed here
const handAdded = ({ listingId, reservationId }: { listingId: string; reservationId: string }) =>
    ({ id: reservationId, listingId, source: { in: HAND_ADDED_SOURCES } });

/** Admins change the dates or details of a manual booking or blocked dates. */
export async function PATCH(request: Request, { params }: Context) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;
    const { entry, response: invalid } = await readEntry(request);
    if (invalid) return invalid;

    try {
        const updated = await prisma.$transaction(async (tx) => {
            const existing = await tx.reservation.findFirst({ where: handAdded(ids), select: { id: true } });
            if (!existing) return null;
            await holdDates(tx, ids.listingId, entry, existing.id);
            return tx.reservation.update({ where: { id: existing.id }, data: entry, select: ENTRY_FIELDS });
        });
        return updated ? NextResponse.json(updated) : NextResponse.json({ error: 'Not found' }, { status: 404 });
    } catch (error) {
        return saveFailed(error);
    }
}

/** Admins remove a manual booking or blocked dates. Other reservations are untouched. */
export async function DELETE(_request: Request, { params }: Context) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const { count } = await prisma.reservation.deleteMany({ where: handAdded(ids) });
    if (count === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ deleted: true });
}
