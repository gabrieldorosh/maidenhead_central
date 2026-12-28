import { NextResponse } from 'next/server';
import prisma from '@/app/libs/prismadb';
import { requireAdmin } from '@/app/libs/admin';
import { ICS_URL_ERROR, isAllowedIcsUrl } from '@/app/libs/icsUrl';

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ listingId: string }> }
) {
    try {
        const { response } = await requireAdmin();
        if (response) return response;

        const body = await request.json();
        const { icsUrl } = body;

        const { listingId } = await params;

        if (!listingId || !/^[a-f0-9]{24}$/i.test(listingId)) {
            return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
        }

        const listing = await prisma.listing.findUnique({
            where: {
                id: listingId
            }
        });

        if (!listing) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        if (icsUrl !== null && icsUrl !== undefined && icsUrl !== '' && !isAllowedIcsUrl(icsUrl)) {
            return NextResponse.json({ error: ICS_URL_ERROR }, { status: 400 });
        }

        const updatedListing = await prisma.listing.update({
            where: {
                id: listingId
            },
            data: {
                icsUrl: icsUrl ? icsUrl.trim() : null,
                // A new feed starts with a clean status (#51)
                lastIcsSyncAt: null,
                lastIcsSyncSummary: null,
                lastIcsSyncError: null,
                lastIcsSyncErrorAt: null,
            }
        });

        return NextResponse.json(updatedListing);
    } catch (error: any) {
        console.error('Update listing ICS URL error:', error);
        return NextResponse.json({ 
            error: 'Internal server error' 
        }, { status: 500 });
    }
}
