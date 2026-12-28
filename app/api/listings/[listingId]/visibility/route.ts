import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { isListingVisibility, LISTING_VISIBILITY } from '@/app/libs/listingVisibility';

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ listingId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!listingId || !/^[a-f0-9]{24}$/i.test(listingId)) {
        return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    const { visibility } = await request.json().catch(() => ({}));
    if (!isListingVisibility(visibility)) {
        return NextResponse.json({
            error: `visibility must be one of: ${LISTING_VISIBILITY.join(', ')}`
        }, { status: 400 });
    }

    const existing = await prisma.listing.findUnique({
        where: { id: listingId },
        select: { id: true }
    });
    if (!existing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const listing = await prisma.listing.update({
        where: { id: listingId },
        data: { visibility },
        select: { id: true, visibility: true }
    });

    return NextResponse.json(listing);
}
