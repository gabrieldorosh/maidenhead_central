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

    if (!listingId || !/^[a-f0-9]{24}$/i.test(listingId)) {
        return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
        return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    // Only the fields sent are changed, so each settings section can save on its own
    const data: Record<string, unknown> = {};
    const counts: [string, string][] = [
        ["guestCount", "Maximum guests"],
        ["roomCount", "Bedrooms"],
        ["bathroomCount", "Bathrooms"],
        ["price", "Price per night"],
        ["minStay", "Minimum stay"],
    ];
    for (const [key, label] of counts) {
        if (body[key] === undefined) continue;
        const value = parseInt(body[key]);
        if (!Number.isFinite(value) || value < 1) {
            return NextResponse.json({ error: `${label} must be 1 or more` }, { status: 400 });
        }
        data[key] = value;
    }
    for (const key of ["category", "locationValue", "title", "description"]) {
        if (body[key] === undefined) continue;
        if (typeof body[key] !== "string" || !body[key].trim()) {
            return NextResponse.json({ error: `${key} can't be empty` }, { status: 400 });
        }
        data[key] = body[key].trim();
    }
    if (typeof data.title === "string" && data.title.length > 60) {
        return NextResponse.json({ error: "Keep the name to 60 characters or fewer" }, { status: 400 });
    }

    // Optional badge; an empty value removes it
    if (body.badge !== undefined) {
        if (body.badge !== null && typeof body.badge !== "string") {
            return NextResponse.json({ error: "The badge must be text" }, { status: 400 });
        }
        const badge = (body.badge ?? "").trim();
        if (badge.length > 24) {
            return NextResponse.json({ error: "Keep the badge to 24 characters or fewer" }, { status: 400 });
        }
        data.badge = badge || null;
    }

    // Photos: imageSrc is the cover, images are the rest of the gallery
    const isPhotoUrl = (value: unknown) => typeof value === "string" && /^https:\/\//.test(value);
    if (body.imageSrc !== undefined) {
        if (!isPhotoUrl(body.imageSrc)) {
            return NextResponse.json({ error: "The cover photo must be an uploaded image" }, { status: 400 });
        }
        data.imageSrc = body.imageSrc;
    }
    if (body.images !== undefined) {
        if (!Array.isArray(body.images) || body.images.length > 40 || !body.images.every(isPhotoUrl)) {
            return NextResponse.json({ error: "Photos must be uploaded images (up to 40)" }, { status: 400 });
        }
        data.images = body.images;
    }

    if (Object.keys(data).length === 0) {
        return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    // Any admin can manage any listing
    const existingListing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true },
    });

    if (!existingListing) {
        return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const listing = await prisma.listing.update({
        where: { id: listingId },
        data,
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