import { NextResponse } from 'next/server';
import calendarSync from '@/app/libs/calendarSync';
import getCurrentUser from '@/app/actions/getCurrentUser';
import prisma from '@/app/libs/prismadb';
import { ICS_URL_ERROR, isAllowedIcsUrl } from '@/app/libs/icsUrl';

export async function POST(request: Request) {
    try {
        // Check if user is authenticated
        const currentUser = await getCurrentUser();
        
        if (!currentUser) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        // The feed URL always comes from the saved listing, never from the
        // request body, so it has been validated by the listing ICS route.
        const { listingId, forceResync = false } = body;

        if (!listingId || typeof listingId !== 'string') {
            return NextResponse.json({ error: 'Missing listingId' }, { status: 400 });
        }

        // Verify the user owns this listing
        const listing = await prisma.listing.findUnique({
            where: { id: listingId },
            select: { userId: true, title: true, icsUrl: true }
        });

        if (!listing) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        if (listing.userId !== currentUser.id) {
            return NextResponse.json({ 
                error: 'Unauthorized - You can only sync your own listings' 
            }, { status: 403 });
        }

        if (!listing.icsUrl) {
            return NextResponse.json({
                error: 'Save a calendar URL for this listing before syncing'
            }, { status: 400 });
        }

        if (!isAllowedIcsUrl(listing.icsUrl)) {
            return NextResponse.json({ error: ICS_URL_ERROR }, { status: 400 });
        }

        const result = await calendarSync({ listingId, icsUrl: listing.icsUrl, forceResync: forceResync === true });
        
        // Update the last sync timestamp
        await prisma.listing.update({
            where: { id: listingId },
            data: { lastIcsSyncAt: new Date() }
        });
        
        return NextResponse.json({ 
            status: 'synced',
            message: `Calendar synced successfully for "${listing.title}"`,
            result
        });
    } catch (error: any) {
        console.error('Calendar sync error:', error);
        const msg = error.message || JSON.stringify(error);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}