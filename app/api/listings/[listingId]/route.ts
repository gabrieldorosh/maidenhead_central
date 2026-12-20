import { NextResponse } from "next/server";

import { requireAdmin } from "@/app/libs/admin";
import prisma from "@/app/libs/prismadb";
import { parseMoney } from "@/app/libs/money";
import { validateDiscounts } from "@/app/libs/discounts";
import { validateExtras } from "@/app/libs/extras";
import { randomUUID } from "crypto";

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
    // Prices may have pence, e.g. 493.20
    if (body.price !== undefined) {
        const price = parseMoney(body.price);
        if (price === null || price < 1) {
            return NextResponse.json({ error: "Price per night must be £1 or more, with up to 2 decimal places" }, { status: 400 });
        }
        data.price = price;
    }

    // Extra guest pricing (#89): both optional; empty clears them
    const isEmpty = (value: unknown) => value === null || value === "";
    if (body.includedGuests !== undefined) {
        const value = isEmpty(body.includedGuests) ? null : Number(body.includedGuests);
        if (value !== null && (!Number.isInteger(value) || value < 1)) {
            return NextResponse.json({ error: "Guests included must be 1 or more, or empty" }, { status: 400 });
        }
        data.includedGuests = value;
    }
    if (body.extraGuestFee !== undefined) {
        if (isEmpty(body.extraGuestFee)) {
            data.extraGuestFee = null;
        } else {
            const value = parseMoney(body.extraGuestFee);
            if (value === null) {
                return NextResponse.json({ error: "Extra guest fee must be an amount like 30 or 30.50, or empty" }, { status: 400 });
            }
            data.extraGuestFee = value || null; // 0 means no fee
        }
    }

    // Cleaning fee charged to guests once per stay; empty or 0 removes it
    if (body.cleaningFee !== undefined) {
        if (body.cleaningFee === null || body.cleaningFee === "") {
            data.cleaningFee = null;
        } else {
            const fee = parseMoney(body.cleaningFee);
            if (fee === null || fee > 10_000) {
                return NextResponse.json({ error: "Cleaning fee must be an amount like 160 or 159.99, or empty" }, { status: 400 });
            }
            data.cleaningFee = fee || null;
        }
    }

    // Extras guests can add (cot, high chair...): the whole list is replaced each time
    if (body.extras !== undefined) {
        const result = validateExtras(body.extras, () => randomUUID());
        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: 400 });
        }
        data.extras = result.extras;
    }

    // Host discounts: the whole list is replaced each time
    if (body.discounts !== undefined) {
        const result = validateDiscounts(body.discounts, () => randomUUID());
        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: 400 });
        }
        data.discounts = result.discounts;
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

    // "Hosted by": optional name, photo and a line about the host; empty clears
    const host: Record<string, string | null> = {};
    const hostText: [string, number, string][] = [["hostName", 60, "name"], ["hostBio", 200, "line about the host"]];
    for (const [key, max, label] of hostText) {
        if (body[key] === undefined) continue;
        if (body[key] !== null && typeof body[key] !== "string") {
            return NextResponse.json({ error: `The host ${label} must be text` }, { status: 400 });
        }
        const value = (body[key] ?? "").trim();
        if (value.length > max) {
            return NextResponse.json({ error: `Keep the host ${label} to ${max} characters or fewer` }, { status: 400 });
        }
        host[key] = value || null;
    }
    if (body.hostImage !== undefined) {
        if (body.hostImage !== null && body.hostImage !== "" && !isPhotoUrl(body.hostImage)) {
            return NextResponse.json({ error: "The host photo must be an uploaded image" }, { status: 400 });
        }
        host.hostImage = body.hostImage || null;
    }
    Object.assign(data, host);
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
    if (body.slideshowImages !== undefined) {
        if (!Array.isArray(body.slideshowImages) || body.slideshowImages.length > 41 || !body.slideshowImages.every(isPhotoUrl)) {
            return NextResponse.json({ error: "Slideshow photos must be uploaded images" }, { status: 400 });
        }
        data.slideshowImages = Array.from(new Set(body.slideshowImages as string[]));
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

    // The same host details can be copied to every home in one go
    if (body.hostForAllHomes === true && Object.keys(host).length > 0) {
        await prisma.listing.updateMany({ where: { id: { not: listingId } }, data: host });
    }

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