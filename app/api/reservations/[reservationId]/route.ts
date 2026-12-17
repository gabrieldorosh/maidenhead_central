import { NextResponse } from "next/server";

import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";

interface IParams {
    reservationId?: string;
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<IParams> } 
) {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return NextResponse.error();
    }

    const { reservationId } = await params;

    if (!reservationId || typeof reservationId !== "string") {
        throw new Error("Invalid reservation ID");
    }

    // Website bookings made through a booking request must be cancelled from the
    // Booking requests page, so the request, the guest email and the check-in
    // email all stay in step.
    const linkedRequest = await prisma.bookingRequest.findFirst({
        where: { reservationId },
        select: { id: true },
    });

    if (linkedRequest) {
        return NextResponse.json(
            { error: 'This booking came from a booking request. Cancel it on the Booking requests page so the guest is told.' },
            { status: 409 }
        );
    }

    const reservation = await prisma.reservation.deleteMany({
        where: {
            id: reservationId,
            OR: [
                { userId: currentUser.id },
                { listing: { userId: currentUser.id}}
            ]
        }
    });

    return NextResponse.json(reservation);
}