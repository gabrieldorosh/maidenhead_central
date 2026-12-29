import { NextResponse } from 'next/server';
import calendarSync from '@/app/libs/calendarSync';
import { requireAdmin } from '@/app/libs/admin';
import { isObjectId } from '@/app/libs/objectId';
import prisma from '@/app/libs/prismadb';
import { ICS_URL_ERROR, isAllowedIcsUrl } from '@/app/libs/icsUrl';
import { recordSyncFailure, recordSyncSuccess, syncErrorText } from '@/app/libs/calendarSyncStatus.server';

export async function POST(request: Request) {
    try {
        const { response } = await requireAdmin();
        if (response) return response;

        const body = await request.json();
        // The feed URL always comes from the saved listing, never from the
        // request body, so it has been validated by the listing ICS route.
        const { listingId, forceResync = false } = body;

        if (!isObjectId(listingId)) {
            return NextResponse.json({ error: 'Missing listingId' }, { status: 400 });
        }

        const listing = await prisma.listing.findUnique({
            where: { id: listingId },
            select: { title: true, icsUrl: true }
        });

        if (!listing) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        if (!listing.icsUrl) {
            return NextResponse.json({
                error: 'Save a calendar URL for this listing before syncing'
            }, { status: 400 });
        }

        if (!isAllowedIcsUrl(listing.icsUrl)) {
            return NextResponse.json({ error: ICS_URL_ERROR }, { status: 400 });
        }

        let result;
        try {
            result = await calendarSync({ listingId, icsUrl: listing.icsUrl, forceResync: forceResync === true, allowEmpty: true });
        } catch (error: unknown) {
            await recordSyncFailure(listingId, error);
            console.error('Calendar sync error:', error);
            return NextResponse.json({ error: syncErrorText(error) }, { status: 502 });
        }

        await recordSyncSuccess(listingId, result);

        return NextResponse.json({ 
            status: 'synced',
            message: `Calendar synced successfully for "${listing.title}"`,
            result
        });
    } catch (error: unknown) {
        console.error('Calendar sync error:', error);
        return NextResponse.json({ error: "Couldn't sync the calendar. Try again." }, { status: 500 });
    }
}
