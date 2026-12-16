import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { generateExportToken } from '@/app/libs/icalExport';

// Creates or replaces the listing's iCal export token. Replacing it breaks
// the old URL, so anyone who had it loses access.
export async function POST(
    _request: Request,
    { params }: { params: Promise<{ listingId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!listingId || typeof listingId !== 'string') {
        return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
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
        data: { icalExportToken: generateExportToken() },
        select: { icalExportToken: true }
    });

    return NextResponse.json(listing);
}

// Turns the export off.
export async function DELETE(
    _request: Request,
    { params }: { params: Promise<{ listingId?: string }> }
) {
    const { response } = await requireAdmin();
    if (response) return response;

    const { listingId } = await params;
    if (!listingId || typeof listingId !== 'string') {
        return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
    }

    await prisma.listing.updateMany({
        where: { id: listingId },
        data: { icalExportToken: null }
    });

    return NextResponse.json({ icalExportToken: null });
}
