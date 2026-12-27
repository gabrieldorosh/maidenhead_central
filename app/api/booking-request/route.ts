import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import { NextRequest, NextResponse } from 'next/server';
import { createMailer } from '@/app/libs/mailer';
import prismadb from '@/app/libs/prismadb';
import { createBookingDecisionEmail, createBookingRequestEmail } from '@/app/libs/emailTemplates';
import { formatUkDate, overlappingReservations, validateBooking } from '@/app/libs/bookingRules';
import { isPubliclyVisible } from '@/app/libs/listingVisibility';
import { COOLDOWN, syncIfStale } from '@/app/libs/calendarFreshness';
import { currentTermsVersion, hasAcceptedTerms } from '@/app/libs/terms';
import { cardPaymentsOn } from '@/app/libs/sumup';

const resend = createMailer();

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
            include: { user: true },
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

        // Limit abuse: anyone can post here without signing in, and each request
        // emails the address given. Counted from stored requests, so no IPs are kept.
        const now = Date.now();
        const [fromThisEmail, forThisListing] = await Promise.all([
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
        if (fromThisEmail >= MAX_REQUESTS_PER_EMAIL_PER_DAY || forThisListing >= MAX_REQUESTS_PER_LISTING_PER_HOUR) {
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
            },
        });

        // Notify the host by email (best effort: the request is visible in the app either way)
        let emailId: string | undefined;
        // To the addresses set on the Team page (Gabe and the owner to start with)
        const notify = await getNotificationEmails(listing.user.email);
        if (notify.length) {
            try {
                const checkInDate = formatUkDate(booking.startDate);
                const checkOutDate = formatUkDate(booking.endDate);

                const emailHtml = createBookingRequestEmail({
                    listing: {
                        title: listing.title,
                        locationValue: listing.locationValue,
                        guestCount: listing.guestCount,
                        roomCount: listing.roomCount,
                        bathroomCount: listing.bathroomCount,
                    },
                    guest: {
                        name: booking.guestName,
                        email: booking.guestEmail,
                        phone: booking.guestPhone,
                    },
                    booking: {
                        checkInDate,
                        checkOutDate,
                        nights: booking.nights,
                        totalPrice: booking.totalPrice,
                        discountAmount: booking.discountAmount,
                        offersAmount: booking.offersAmount,
                        extras: booking.extras,
                        guestCount: booking.guestCount,
                        meetsMinStay: true,
                    },
                    message: booking.message ?? undefined,
                });

                const emailData = await resend.emails.send({
                    from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                    to: notify,
                    replyTo: [booking.guestEmail],
                    subject: `New Booking Request - ${listing.title} - ${checkInDate}`,
                    html: emailHtml,
                });
                if (emailData.error) {
                    console.error('Booking request email error:', emailData.error);
                }
                emailId = emailData.data?.id;
            } catch (emailError) {
                console.error('Booking request email error:', emailError);
            }
        }

        // Confirm receipt to the guest (best effort)
        try {
            const guestEmail = await resend.emails.send({
                from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                to: [booking.guestEmail],
                replyTo: await getNotificationEmails(listing.user.email),
                subject: `Booking request received - ${listing.title}`,
                html: createBookingDecisionEmail({
                    guestName: booking.guestName,
                    listingTitle: listing.title,
                    checkInDate: formatUkDate(booking.startDate),
                    checkOutDate: formatUkDate(booking.endDate),
                    nights: booking.nights,
                    guestCount: booking.guestCount,
                    totalPrice: booking.totalPrice,
                    discountAmount: booking.discountAmount,
                    offersAmount: booking.offersAmount,
                    offerSummary: booking.offerSummary,
                    cleaningFee: booking.cleaningFee,
                    extras: booking.extras,
                    status: 'PENDING',
                }),
            });
            if (guestEmail.error) {
                console.error('Guest confirmation email error:', guestEmail.error);
            }
        } catch (emailError) {
            console.error('Guest confirmation email error:', emailError);
        }

        return NextResponse.json({
            success: true,
            requestId: bookingRequest.id,
            emailId,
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
