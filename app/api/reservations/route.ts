import { NextResponse } from "next/server";
import { publicListingWhere } from "@/app/libs/listingVisibility";

import prisma from "@/app/libs/prismadb";
import getCurrentUser from "@/app/actions/getCurrentUser";
import { RESERVATION_SOURCE } from "@/app/libs/reservationSource";

export async function POST(
    request: Request,
) {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return NextResponse.error();
    }

    const body = await request.json();

    const {
        listingId,
        startDate,
        endDate,
        // price, // Unused for now
        totalPrice,
    } = body;

    if (!listingId || !startDate || !endDate || !totalPrice ) {
        return NextResponse.error();
    }

    // Hidden and archived listings can't be booked
    const bookable = await prisma.listing.findFirst({
        where: { id: listingId, ...publicListingWhere },
        select: { id: true }
    });

    if (!bookable) {
        return NextResponse.json({ error: 'This property is not available to book' }, { status: 404 });
    }

    // Create a listing and reservation
    const listingAndReservation = await prisma.listing.update({
        where: {
            id: listingId,
        },
        data: {
            reservations: {
                create: {
                    userId: currentUser.id,
                    startDate,
                    endDate,
                    totalPrice,
                    source: RESERVATION_SOURCE.WEBSITE,
                }
            }
        },
        // Don't return the listing's private fields (e.g. its feed URL)
        select: { id: true }
    });

    return NextResponse.json(listingAndReservation);
}
