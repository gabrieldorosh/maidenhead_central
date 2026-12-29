import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';
import getCurrentUser from '@/app/actions/getCurrentUser';
import { refreshScheduledCheckInEmails } from '@/app/libs/checkInEmail';
import { lookupArea } from '@/app/libs/approxArea';
import { HouseCharge, validateCharges } from '@/app/libs/houseRules';

const FIELDS = {
    address: 500,
    checkInTime: 20,
    checkOutTime: 20,
    arrivalInstructions: 5000,
    houseRules: 5000,
    wifiName: 100,
    wifiPassword: 100,
    checkoutNotes: 3000,
    thankYouNote: 3000,
} as const;

type Field = keyof typeof FIELDS;

async function ownListing(listingId: string | undefined) {
    const currentUser = await getCurrentUser();
    if (!currentUser) return { response: NextResponse.json({ error: 'Unauthorised' }, { status: 401 }) };
    if (!listingId || !/^[a-f0-9]{24}$/i.test(listingId)) {
        return { response: NextResponse.json({ error: 'Listing not found' }, { status: 404 }) };
    }
    const listing = await prisma.listing.findFirst({
        where: { id: listingId, ...manageableListingWhere(currentUser) },
        select: { id: true },
    });
    if (!listing) return { response: NextResponse.json({ error: 'Listing not found' }, { status: 404 }) };
    return { listing };
}

/** Host reads the details that go in guests' check-in emails. */
export async function GET(_request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { listing, response } = await ownListing((await params).listingId);
    if (response) return response;

    const info = await prisma.listingGuestInfo.findUnique({ where: { listingId: listing.id } });
    return NextResponse.json(info || {}, { headers: { 'Cache-Control': 'no-store' } });
}

/** Host saves the check-in details. Empty fields are cleared. */
export async function PUT(request: Request, { params }: { params: Promise<{ listingId?: string }> }) {
    const { listing, response } = await ownListing((await params).listingId);
    if (response) return response;

    const body = await request.json().catch(() => ({}));
    const data = {} as Record<Field, string | null>;
    for (const [field, max] of Object.entries(FIELDS) as [Field, number][]) {
        const value = body?.[field];
        if (value !== undefined && value !== null && typeof value !== 'string') {
            return NextResponse.json({ error: `${field} must be text` }, { status: 400 });
        }
        data[field] = typeof value === 'string' ? value.trim().slice(0, max) || null : null;
    }

    // Left alone when not sent, unlike the text above
    const rules: { charges?: HouseCharge[]; petsAllowed?: boolean | null } = {};
    if (body?.charges !== undefined) {
        const result = validateCharges(body.charges);
        if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
        rules.charges = result.charges;
    }
    if (body?.petsAllowed !== undefined) {
        if (body.petsAllowed !== null && typeof body.petsAllowed !== 'boolean') {
            return NextResponse.json({ error: 'Choose whether pets are allowed' }, { status: 400 });
        }
        rules.petsAllowed = body.petsAllowed;
    }

    const info = await prisma.listingGuestInfo.upsert({
        where: { listingId: listing.id },
        create: { listingId: listing.id, ...data, ...rules },
        update: { ...data, ...rules },
    });

    // Today's queued check-in emails were written with the old details
    await refreshScheduledCheckInEmails(listing.id);

    // Keep the public map's approximate area in step with the address
    if (data.address) {
        const area = await lookupArea(data.address);
        if (area) await prisma.listing.update({ where: { id: listing.id }, data: area });
    }

    return NextResponse.json(info);
}
