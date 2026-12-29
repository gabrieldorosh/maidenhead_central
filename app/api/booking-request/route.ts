import { after, NextRequest, NextResponse } from 'next/server';
import prismadb from '@/app/libs/prismadb';
import getCurrentUser from '@/app/actions/getCurrentUser';
import { overlappingReservations, validateBooking } from '@/app/libs/bookingRules';
import { isPubliclyVisible } from '@/app/libs/listingVisibility';
import { COOLDOWN, syncIfStale } from '@/app/libs/calendarFreshness';
import { currentTermsVersion, hasAcceptedTerms } from '@/app/libs/terms';
import { cardPaymentsOn } from '@/app/libs/sumup';
import { allowFromPlace, REQUEST_LIMITS } from '@/app/libs/loginLimit';
import { sendRequestEmails } from '@/app/libs/requestEmails.server';

const MAX_REQUESTS_PER_EMAIL_PER_DAY = 3;
const MAX_REQUESTS_PER_LISTING_PER_HOUR = 20;

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { listingId, startDate, endDate, guestInfo = {}, message, acceptedTerms } = body ?? {};

        if (!hasAcceptedTerms(acceptedTerms)) {
            return NextResponse.json(
                { error: 'Please accept the booking terms and house rules' },
                { status: 400 }
            );
        }

        if (!listingId || typeof listingId !== 'string' || !/^[a-f0-9]{24}$/i.test(listingId)) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        // Fetch listing details including host information
        const listing = await prismadb.listing.findUnique({
            where: { id: listingId },
        });

        // Hidden and archived listings can't be requested (#23)
        if (!listing || !isPubliclyVisible(listing)) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        // Validate everything on the server and recalculate the price (the client's totalPrice is ignored)
        const result = validateBooking(
            {
                startDate,
                endDate,
                guestCount: guestInfo.guestCount,
                guestName: guestInfo.name,
                guestEmail: guestInfo.email,
                guestPhone: guestInfo.phone,
                message,
                extraIds: body?.extraIds,
            },
            listing
        );

        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: 400 });
        }
        const booking = result.booking;

        // The same request again, e.g. sent twice on a bad connection: it's already with the host
        const already = await prismadb.bookingRequest.findFirst({
            where: {
                listingId: listing.id, status: 'PENDING', guestEmail: booking.guestEmail,
                startDate: booking.startDate, endDate: booking.endDate, guestCount: booking.guestCount,
                createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
            },
            select: { id: true },
        });
        if (already) {
            return NextResponse.json({ success: true, requestId: already.id, message: 'Booking request sent successfully' });
        }

        // Limit abuse: anyone can post here without signing in, and each request
        // emails the address given. The limit for one place comes first, so nobody can
        // use up the home's hourly allowance and shut real guests out.
        const now = Date.now();
        const [fromThisPlace, fromThisEmail, forThisListing] = await Promise.all([
            allowFromPlace('booking-request', request.headers, REQUEST_LIMITS.bookingRequest),
            prismadb.bookingRequest.count({
                where: {
                    guestEmail: { equals: booking.guestEmail, mode: 'insensitive' },
                    createdAt: { gte: new Date(now - 24 * 60 * 60 * 1000) },
                },
            }),
            prismadb.bookingRequest.count({
                where: { listingId: listing.id, createdAt: { gte: new Date(now - 60 * 60 * 1000) } },
            }),
        ]);
        if (!fromThisPlace || fromThisEmail >= MAX_REQUESTS_PER_EMAIL_PER_DAY || forThisListing >= MAX_REQUESTS_PER_LISTING_PER_HOUR) {
            return NextResponse.json(
                { error: 'Too many booking requests. Please try again later or contact us directly.' },
                { status: 429 }
            );
        }

        // Pick up bookings made on Airbnb in the meantime. If Airbnb can't be
        // reached, carry on: it's checked again when the host accepts.
        await syncIfStale(listing.id, COOLDOWN.request);

        // Reject dates that are already booked (website, imported or manual reservations)
        const clash = await prismadb.reservation.findFirst({
            where: overlappingReservations(listing.id, booking.startDate, booking.endDate),
            select: { id: true },
        });
        if (clash) {
            return NextResponse.json(
                { error: 'Sorry, some of those dates are no longer available' },
                { status: 409 }
            );
        }

        // Sent while signed in as one of the team: a try-out, whatever email it gives
        const sender = await getCurrentUser().catch(() => null);

        // Save the request first so it is never lost, even if the email fails
        const bookingRequest = await prismadb.bookingRequest.create({
            data: {
                listingId: listing.id,
                guestName: booking.guestName,
                guestEmail: booking.guestEmail,
                guestPhone: booking.guestPhone,
                guestCount: booking.guestCount,
                startDate: booking.startDate,
                endDate: booking.endDate,
                nights: booking.nights,
                totalPrice: booking.totalPrice,
                discountAmount: booking.discountAmount,
                offersAmount: booking.offersAmount || null,
                offerSummary: booking.offerSummary,
                cleaningFee: booking.cleaningFee || null,
                extras: booking.extras,
                message: booking.message,
                termsAcceptedAt: new Date(),
                termsVersion: currentTermsVersion(cardPaymentsOn()),
                ...((sender?.isAdmin || sender?.isCleaner) && { practice: true }),
                hostEmailPending: true,
                guestEmailPending: true,
            },
        });

        // The request is saved, so the guest needn't wait for the emails. Any that
        // fail are tried again by the 15-minute job.
        after(() => sendRequestEmails(bookingRequest.id));

        return NextResponse.json({
            success: true,
            requestId: bookingRequest.id,
            message: 'Booking request sent successfully',
        });

    } catch (error) {
        console.error('Booking request error:', error);
        return NextResponse.json(
            { error: 'Failed to send booking request' }, 
            { status: 500 }
        );
    }
}
