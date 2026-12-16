import { NextResponse } from "next/server";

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
        }
    });

    return NextResponse.json(listingAndReservation);
}
