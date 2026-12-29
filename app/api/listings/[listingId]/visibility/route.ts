import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdminFor } from '@/app/libs/admin';
import { isListingVisibility, LISTING_VISIBILITY } from '@/app/libs/listingVisibility';

export async function PATCH(request: Request, { params }: { params: Promise<{ listingId: string }> }) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const { visibility } = await request.json().catch(() => ({}));
    if (!isListingVisibility(visibility)) {
        return NextResponse.json({
            error: `visibility must be one of: ${LISTING_VISIBILITY.join(', ')}`
        }, { status: 400 });
    }

    const { count } = await prisma.listing.updateMany({ where: { id: ids.listingId }, data: { visibility } });
    if (!count) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    return NextResponse.json({ id: ids.listingId, visibility });
}
