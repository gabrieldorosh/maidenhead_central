import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireAdminFor } from '@/app/libs/admin';
import { generateExportToken } from '@/app/libs/icalExport';

// Creates or replaces the listing's iCal export token. Replacing it breaks
// the old URL, so anyone who had it loses access.
export async function POST(_request: Request, { params }: { params: Promise<{ listingId: string }> }) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    const icalExportToken = generateExportToken();
    const { count } = await prisma.listing.updateMany({ where: { id: ids.listingId }, data: { icalExportToken } });
    if (!count) return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    return NextResponse.json({ icalExportToken });
}

// Turns the export off.
export async function DELETE(_request: Request, { params }: { params: Promise<{ listingId: string }> }) {
    const { ids, response } = await requireAdminFor(params);
    if (response) return response;

    await prisma.listing.updateMany({ where: { id: ids.listingId }, data: { icalExportToken: null } });
    return NextResponse.json({ icalExportToken: null });
}
