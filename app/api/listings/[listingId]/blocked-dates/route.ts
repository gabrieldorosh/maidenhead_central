import { NextResponse } from 'next/server';

import { requireAdminFor } from '@/app/libs/admin';
import { holdDates } from '@/app/libs/holdDates';
import prisma from '@/app/libs/prismadb';
import { HAND_ADDED_SOURCES } from '@/app/libs/reservationSource';
import { ENTRY_FIELDS, readEntry, saveFailed } from './entries';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ listingId: string }> };

/** Admins list a listing's upcoming manual bookings and blocked dates. */
export async function GET(_request: Request, { params }: Context) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const entries = await prisma.reservation.findMany({
        where: {
            listingId: ids.listingId,
            source: { in: HAND_ADDED_SOURCES },
            endDate: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        select: ENTRY_FIELDS,
        orderBy: { startDate: 'asc' },
    });

    return NextResponse.json(entries, { headers: { 'Cache-Control': 'no-store' } });
}

/** Admins block dates (#46) or add a booking taken elsewhere (#49). */
export async function POST(request: Request, { params }: Context) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;
    const { entry, response: invalid } = await readEntry(request);
    if (invalid) return invalid;

    try {
        const reservation = await prisma.$transaction(async (tx) => {
            // Held under the listing owner, like website and imported bookings
            const { id: listingId, userId } = await holdDates(tx, ids.listingId, entry);
            return tx.reservation.create({ data: { userId, listingId, ...entry }, select: ENTRY_FIELDS });
        });
        return NextResponse.json(reservation, { status: 201 });
    } catch (error) {
        return saveFailed(error);
    }
}
