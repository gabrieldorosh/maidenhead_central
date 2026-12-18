import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { HAND_ADDED_SOURCES } from '@/app/libs/reservationSource';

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
