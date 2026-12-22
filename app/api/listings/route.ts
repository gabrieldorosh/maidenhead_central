import { NextResponse } from "next/server";
import { parseMoney } from "@/app/libs/money";

import prisma from "../../libs/prismadb";
import { requireAdmin } from "@/app/libs/admin";
import { freeSlug, slugify } from "@/app/libs/listingAddress";
import { lookupArea } from "@/app/libs/approxArea";

const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

// Add a property. It starts hidden so photos and details can be finished
// first; the address is kept with the private check-in details.
export async function POST(
    request: Request
) {
    const { user: currentUser, response } = await requireAdmin();
    if (response) return response;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
        return NextResponse.json({ error: "Fill in the property details" }, { status: 400 });
    }

    const title = text(body.title);
    const description = text(body.description);
    const imageSrc = text(body.imageSrc);
    const addressLine1 = text(body.addressLine1);
    const addressLine2 = text(body.addressLine2);
    const town = text(body.town);
    const postcode = text(body.postcode).toUpperCase();
    const counts = {
        guestCount: parseInt(body.guestCount, 10),
        roomCount: parseInt(body.roomCount, 10),
        bathroomCount: parseInt(body.bathroomCount, 10),
        price: parseMoney(body.price) ?? NaN,
        minStay: parseInt(body.minStay ?? 2, 10),
    };

    if (!title) return NextResponse.json({ error: "Enter a name for the property" }, { status: 400 });
    if (!addressLine1 || !town) return NextResponse.json({ error: "Enter the address" }, { status: 400 });
    if (!UK_POSTCODE.test(postcode)) return NextResponse.json({ error: "Enter a UK postcode like SL6 1AA" }, { status: 400 });
    if (!/^https:\/\//.test(imageSrc)) return NextResponse.json({ error: "Add a cover photo" }, { status: 400 });
    if (!description) return NextResponse.json({ error: "Write a short description" }, { status: 400 });
    if (Object.values(counts).some((n) => !Number.isFinite(n) || n < 1)) {
        return NextResponse.json({ error: "Price, rooms, guests and minimum stay must be 1 or more" }, { status: 400 });
    }

    const address = [addressLine1, addressLine2, town, postcode].filter(Boolean).join("\n");
    // Approximate area for the public map; the listing is still created if the lookup fails
    const area = await lookupArea(address);

    const slug = slugify(title);
    const others = await prisma.listing.findMany({ select: { id: true, title: true, slug: true, oldSlugs: true } });

    const listing = await prisma.listing.create({
        data: {
            ...(area ?? {}),
            title,
            slug: slug && freeSlug(slug, others),
            description,
            imageSrc,
            // Categories aren't shown any more; kept because older code reads them
            category: "Home",
            locationValue: "GB",
            visibility: "hidden",
            ...counts,
            userId: currentUser.id,
            guestInfo: {
                create: {
                    address,
                },
            },
        }
    });

    return NextResponse.json(listing);
}
