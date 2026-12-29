import { NextResponse } from "next/server";

import getCurrentUser from "@/app/actions/getCurrentUser";
import { isObjectId } from "@/app/libs/objectId";
import prisma from "@/app/libs/prismadb";
import { manageableListingWhere } from "@/app/libs/admin";

interface IParams {
    reservationId?: string;
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<IParams> } 
) {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const { reservationId } = await params;

    // Malformed IDs would make the ObjectId queries below throw (a 500)
    if (!isObjectId(reservationId)) {
        return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    }

    // Website bookings made through a booking request must be cancelled from the
    // Bookings page, so the request, the guest email and the check-in
    // email all stay in step.
    const linkedRequest = await prisma.bookingRequest.findFirst({
        where: { reservationId },
        select: { id: true },
    });

    if (linkedRequest) {
        return NextResponse.json(
            { error: 'This booking came from a booking request. Cancel it on the Bookings page so the guest is told.' },
            { status: 409 }
        );
    }

    const reservation = await prisma.reservation.deleteMany({
        where: {
            id: reservationId,
            // The guest who booked, or anyone who manages the listing
            // (admins manage every listing)
            OR: [
                { userId: currentUser.id },
                { listing: manageableListingWhere(currentUser) }
            ]
        }
    });

    // Nothing deleted: not found, or not this user's booking or listing
    if (reservation.count === 0) {
        return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    }

    return NextResponse.json(reservation);
}
