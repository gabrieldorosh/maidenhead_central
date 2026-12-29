import prisma from '@/app/libs/prismadb';
import { isDemoMode } from '@/app/libs/demo';
import { buildIcalFeed, isWellFormedExportToken } from '@/app/libs/icalExport';
import { notSyncedReservationWhere } from '@/app/libs/reservationSource';

export const dynamic = 'force-dynamic';

const PAST_DAYS = 30;

// Public iCal feed of a listing's website bookings, e.g.
// /api/calendar/export/<token>.ics. The token is the only credential.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ file?: string }> }
) {
    // The demo never feeds its sample bookings to Airbnb (#88)
    if (isDemoMode()) {
        return new Response('Not found', { status: 404 });
    }

    const token = ((await params).file || '').replace(/\.ics$/, '');

    if (!isWellFormedExportToken(token)) {
        return new Response('Not found', { status: 404 });
    }

    const listing = await prisma.listing.findFirst({
        where: { icalExportToken: token },
        select: { id: true, title: true }
    });

    if (!listing) {
        return new Response('Not found', { status: 404 });
    }

    const since = new Date(Date.now() - PAST_DAYS * 24 * 60 * 60 * 1000);

    const reservations = await prisma.reservation.findMany({
        where: {
            listingId: listing.id,
            endDate: { gte: since },
            // Not reservations imported from Airbnb and other feeds:
            // exporting them back would echo their own dates. Manual
            // bookings and blocked dates are exported, even at £0.
            ...notSyncedReservationWhere,
        },
        select: { id: true, startDate: true, endDate: true, websiteOnly: true },
        orderBy: { startDate: 'asc' }
    });

    // Dates blocked on this website only stay open on Airbnb
    const shared = reservations.filter((r) => !r.websiteOnly);

    return new Response(buildIcalFeed(listing, shared), {
        headers: {
            'Content-Type': 'text/calendar; charset=utf-8',
            'Content-Disposition': 'inline; filename="bookings.ics"',
            'Cache-Control': 'no-store',
        }
    });
}
