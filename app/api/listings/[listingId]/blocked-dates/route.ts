import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { overlappingReservations } from '@/app/libs/bookingRules';
import { validateManualEntry } from '@/app/libs/manualReservation';
import { HAND_ADDED_SOURCES, notSyncedReservationWhere } from '@/app/libs/reservationSource';

export const dynamic = 'force-dynamic';

const isObjectId = (value?: string) => !!value && /^[a-f0-9]{24}$/i.test(value);

class ClashError extends Error {}

/** Admins list a listing's upcoming manual bookings and blocked dates. */
export async function GET(_request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!isObjectId(listingId)) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const entries = await prisma.reservation.findMany({
        where: {
            listingId,
            source: { in: HAND_ADDED_SOURCES },
            endDate: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
        select: { id: true, source: true, startDate: true, endDate: true, totalPrice: true, guestName: true, note: true, websiteOnly: true },
        orderBy: { startDate: 'asc' },
    });

    return NextResponse.json(entries, { headers: { 'Cache-Control': 'no-store' } });
}

/** Admins block dates (#46) or add a booking taken elsewhere (#49). */
export async function POST(request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!isObjectId(listingId)) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    const result = validateManualEntry(body && typeof body === 'object' ? body : {});
    if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: 400 });
    }
    const entry = result.entry;

    try {
        const reservation = await prisma.$transaction(async (tx) => {
            // Same lock as accepting a booking request: touching the listing makes
            // two writers for the same listing conflict instead of both succeeding.
            const listing = await tx.listing.update({
                where: { id: listingId },
                data: { bookingLockedAt: new Date() },
                select: { id: true, userId: true },
            });

            const clash = await tx.reservation.findFirst({
                where: {
                    ...overlappingReservations(listing.id, entry.startDate, entry.endDate),
                    // A website-only block may cover dates taken on Airbnb
                    ...(entry.websiteOnly ? notSyncedReservationWhere : {}),
                },
                select: { id: true },
            });
            if (clash) throw new ClashError();

            return tx.reservation.create({
                data: {
                    // Held under the listing owner, like website and imported bookings
                    userId: listing.userId,
                    listingId: listing.id,
                    startDate: entry.startDate,
                    endDate: entry.endDate,
                    totalPrice: entry.totalPrice,
                    source: entry.source,
                    guestName: entry.guestName,
                    note: entry.note,
                    websiteOnly: entry.websiteOnly,
                },
                select: { id: true, source: true, startDate: true, endDate: true, totalPrice: true, guestName: true, note: true, websiteOnly: true },
            });
        });

        return NextResponse.json(reservation, { status: 201 });
    } catch (error: unknown) {
        if (error instanceof ClashError) {
            return NextResponse.json(
                { error: 'Some of those dates are already booked or blocked. Check Reservations.' },
                { status: 409 }
            );
        }
        const code = (error as { code?: string })?.code;
        if (code === 'P2025') {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }
        if (code === 'P2034') {
            return NextResponse.json({ error: 'Someone else just changed this calendar. Try again.' }, { status: 409 });
        }
        console.error('Failed to add blocked dates:', error);
        return NextResponse.json({ error: "Couldn't save those dates. Try again." }, { status: 500 });
    }
}
