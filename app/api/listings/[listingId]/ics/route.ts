import { NextResponse } from 'next/server';

import { requireAdminFor } from '@/app/libs/admin';
import { ICS_URL_ERROR, isAllowedIcsUrl } from '@/app/libs/icsUrl';
import prisma from '@/app/libs/prismadb';

/** Admins set the home's main calendar link, or clear it. Body: { icsUrl } */
export async function PATCH(request: Request, { params }: { params: Promise<{ listingId: string }> }) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const body = await request.json().catch(() => ({}));
    const icsUrl = body?.icsUrl || null;
    if (icsUrl && !isAllowedIcsUrl(icsUrl)) {
        return NextResponse.json({ error: ICS_URL_ERROR }, { status: 400 });
    }

    // A new feed starts with a clean status (#51)
    const { count } = await prisma.listing.updateMany({
        where: { id: ids.listingId },
        data: { icsUrl: icsUrl?.trim() ?? null, lastIcsSyncAt: null, lastIcsSyncSummary: null, lastIcsSyncError: null, lastIcsSyncErrorAt: null },
    });
    if (!count) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    return NextResponse.json({ icsUrl: icsUrl?.trim() ?? null });
}
