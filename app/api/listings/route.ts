import { NextResponse } from "next/server";

import prisma from "../../libs/prismadb";
import { requireAdmin } from "@/app/libs/admin";

export async function POST(
    request: Request
) {
    const { user: currentUser, response } = await requireAdmin();
    if (response) return response;

    const body = await request.json();
    const {
        title,
        description,
        imageSrc,
        category,
        roomCount,
        bathroomCount,
        guestCount,
        location,
        price
    } = body;

    const listing = await prisma.listing.create({
        data: {
            title,
            description,
            imageSrc,
            category,
            roomCount,
            bathroomCount,
            guestCount,
            locationValue: location.value,
            price: parseInt(price, 10),
            userId: currentUser.id
        }
    });

    return NextResponse.json(listing);
}