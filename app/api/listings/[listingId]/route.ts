import { NextResponse } from "next/server";

import { requireAdmin } from "@/app/libs/admin";
import prisma from "@/app/libs/prismadb";

interface IParams {
    listingId?: string;
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<IParams> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;

    if (!listingId || typeof listingId !== "string") {
        throw new Error("Invalid listing ID");
    }

    const body = await request.json();
    const { category, locationValue, guestCount, roomCount, bathroomCount, price, minStay } = body;

    // validate req fields
    if (!category || !locationValue || !guestCount || !roomCount || !bathroomCount || !price || !minStay) {
        return NextResponse.error();
    }

    // validate num vals
    if (guestCount < 1 || roomCount < 1 || bathroomCount < 1 || price < 1 || minStay < 1) {
        return NextResponse.error();
    }

    // Any admin can manage any listing
    const existingListing = await prisma.listing.findUnique({
        where: {
            id: listingId
        }
    });

    if (!existingListing) {
        return NextResponse.error();
    }

    const listing = await prisma.listing.update({
        where: {
            id: listingId
        },
        data: {
            category: category,
            locationValue: locationValue,
            guestCount: parseInt(guestCount),
            roomCount: parseInt(roomCount),
            bathroomCount: parseInt(bathroomCount),
            price: parseInt(price),
            minStay: parseInt(minStay)
        }
    });

    return NextResponse.json(listing);
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<IParams> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;

    if (!listingId || typeof listingId !== "string") {
        throw new Error("Invalid listing ID");
    }

    const listing = await prisma.listing.deleteMany({
        where: {
            id: listingId
        }
    })

    return NextResponse.json(listing);
} 