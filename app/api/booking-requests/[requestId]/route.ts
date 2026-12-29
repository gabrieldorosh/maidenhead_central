import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import { after, NextResponse } from 'next/server';
import { createMailer } from '@/app/libs/mailer';
import { BookingRequestStatus, Prisma } from '@prisma/client';

import prisma from '@/app/libs/prismadb';
import getCurrentUser from '@/app/actions/getCurrentUser';
import { formatUkDate, overlappingReservations } from '@/app/libs/bookingRules';
import { createBookingDecisionEmail } from '@/app/libs/emailTemplates';
import { createHostDecisionEmail, decisionTitle } from '@/app/libs/hostEmails';
import { notifyHosts } from '@/app/libs/notifyHosts';
import { computePaymentDueAt, generatePaymentReference, referencePropertyCode, getBankDetails, getPaymentDeadlineDays, amountPaid, PAYMENT_STATUS } from '@/app/libs/payments';
import { RESERVATION_SOURCE } from '@/app/libs/reservationSource';
import { manageableListingWhere } from '@/app/libs/admin';
import { bookingRefund, isAskedOnDay } from '@/app/libs/cancellation';
import { cancelScheduledCheckInEmail } from '@/app/libs/checkInEmail';
import { syncListingCalendars } from '@/app/libs/calendarFreshness';
import { ukDateKey } from '@/app/libs/checkIn';
import { roundMoney } from '@/app/libs/money';
import { closeCardCheckouts, settleCardPayments } from '@/app/libs/cardPayments.server';
import { payUrl } from '@/app/libs/payLink';
import { cardPaymentsOn } from '@/app/libs/sumup';

const resend = createMailer();

interface IParams {
    requestId?: string;
}

type Action = 'accept' | 'decline' | 'cancel';

const nextStatus: Record<Action, BookingRequestStatus> = {
    accept: 'ACCEPTED',
    decline: 'DECLINED',
    cancel: 'CANCELLED',
};

// Which statuses each action can be applied to
const allowedFrom: Record<Action, BookingRequestStatus[]> = {
    accept: ['PENDING'],
    decline: ['PENDING'],
    cancel: ['PENDING', 'ACCEPTED'],
};

class ActionError extends Error {
    constructor(message: string, public status: number) {
        super(message);
    }
}

/**
 * Host decides on a booking request: accept, decline or cancel.
 * Body: { action: 'accept' | 'decline' | 'cancel', message?: string }
 * Accepting checks the home's Airbnb calendar first. If that can't be read it
 * stops with code "calendar-unchecked"; send skipCalendarCheck: true to accept anyway.
 * Cancelling a paid booking needs cancelledBy: 'guest' | 'host', and for a guest
 * requestedOn: 'YYYY-MM-DD', the day they asked, which decides the refund.
 */
export async function PATCH(
    request: Request,
    { params }: { params: Promise<IParams> }
) {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
        return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    }

    const { requestId } = await params;
    if (!requestId || !/^[a-f0-9]{24}$/i.test(requestId)) {
        return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const action = body?.action as Action;
    if (!['accept', 'decline', 'cancel'].includes(action)) {
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
    const hostMessage =
        typeof body.message === 'string' ? body.message.trim().slice(0, 2000) || null : null;

    const cancelledBy: 'guest' | 'host' | null = body.cancelledBy === 'guest' || body.cancelledBy === 'host' ? body.cancelledBy : null;
    const requestedOn = typeof body.requestedOn === 'string' ? body.requestedOn : null;

    // Bookings made on Airbnb since the last sync should stop this one
    if (action === 'accept' && body.skipCalendarCheck !== true) {
        const pending = await prisma.bookingRequest.findFirst({
            where: { id: requestId, status: 'PENDING', listing: manageableListingWhere(currentUser) },
            select: { listingId: true },
        });
        if (pending && (await syncListingCalendars(pending.listingId)) === 'failed') {
            return NextResponse.json(
                { error: "We couldn't check the Airbnb calendar just now, so these dates may already be taken there.", code: 'calendar-unchecked' },
                { status: 503 }
            );
        }
    }

    // A card payment made moments ago has to be refunded, so look before cancelling
    if (action === 'cancel') {
        const own = await prisma.bookingRequest.findFirst({
            where: { id: requestId, listing: manageableListingWhere(currentUser) },
            select: { id: true },
        });
        if (own) await settleCardPayments(own.id, { defer: after }).catch((error) => console.error('Card payment check error:', error));
    }

    try {
        const updated = await prisma.$transaction(async (tx) => {
            // Admins can manage any listing's requests; other hosts only their own
            const bookingRequest = await tx.bookingRequest.findFirst({
                where: { id: requestId, listing: manageableListingWhere(currentUser) },
                include: { listing: { include: { guestInfo: { select: { address: true } } } } },
            });
            if (!bookingRequest) {
                throw new ActionError('Request not found', 404);
            }
            if (!allowedFrom[action].includes(bookingRequest.status)) {
                throw new ActionError(
                    `This request is already ${bookingRequest.status.toLowerCase()}`,
                    409
                );
            }

            let reservationId = bookingRequest.reservationId;
            // Bank transfer (#53): the guest gets a reference to pay with
            let payment: { paymentReference: string; paymentStatus: string; paymentDueAt: Date | null } | null = null;

            if (action === 'accept') {
                // Touch the listing first so two accepts for the same listing at the
                // same moment write-conflict (MongoDB doesn't conflict on reads alone),
                // then check again for clashes at the moment of accepting.
                await tx.listing.update({
                    where: { id: bookingRequest.listingId },
                    data: { bookingLockedAt: new Date() },
                    select: { id: true },
                });
                const clash = await tx.reservation.findFirst({
                    where: overlappingReservations(
                        bookingRequest.listingId,
                        bookingRequest.startDate,
                        bookingRequest.endDate
                    ),
                    select: { id: true },
                });
                if (clash) {
                    throw new ActionError(
                        'These dates now clash with another reservation. Decline the request or contact the guest.',
                        409
                    );
                }

                // Guests have no account, so the reservation is held under the host's user,
                // as imported reservations are, and marked as a website booking.
                const reservation = await tx.reservation.create({
                    data: {
                        userId: bookingRequest.listing.userId,
                        listingId: bookingRequest.listingId,
                        startDate: bookingRequest.startDate,
                        endDate: bookingRequest.endDate,
                        totalPrice: bookingRequest.totalPrice,
                        source: RESERVATION_SOURCE.WEBSITE,
                    },
                });
                reservationId = reservation.id;
                payment = {
                    paymentReference: bookingRequest.paymentReference || generatePaymentReference(
                        referencePropertyCode(bookingRequest.listing.guestInfo?.address, bookingRequest.listing.title),
                        bookingRequest.startDate
                    ),
                    paymentStatus: PAYMENT_STATUS.AWAITING,
                    paymentDueAt: computePaymentDueAt(new Date(), bookingRequest.startDate, getPaymentDeadlineDays()),
                };
            }

            let cancellation: { cancelledBy: string; cancelRequestedOn: string | null; refundAmount: number | null; paymentStatus?: string; totalPrice?: number } | null = null;
            if (action === 'cancel') {
                const paid = roundMoney(amountPaid(bookingRequest));
                const isPaid = bookingRequest.paymentStatus === PAYMENT_STATUS.PAID || paid > 0;
                if (isPaid && !cancelledBy) {
                    throw new ActionError('Say whether the guest asked to cancel or you are cancelling', 400);
                }
                let refundAmount = isPaid ? paid : null;
                if (cancelledBy === 'guest') {
                    const askedOn = requestedOn ?? ukDateKey(new Date());
                    if (!isAskedOnDay(askedOn, bookingRequest.createdAt)) {
                        throw new ActionError('Choose the day the guest asked to cancel, between the day they booked and today', 400);
                    }
                    if (isPaid) refundAmount = bookingRefund(bookingRequest, askedOn, paid).amount;
                    cancellation = { cancelledBy, cancelRequestedOn: askedOn, refundAmount };
                } else {
                    cancellation = { cancelledBy: 'host', cancelRequestedOn: null, refundAmount };
                }
                // Moved to dearer dates and the difference never came: only what they paid counts
                if (paid > 0) Object.assign(cancellation, { paymentStatus: PAYMENT_STATUS.PAID, totalPrice: paid });
            }

            if (action === 'cancel' && bookingRequest.reservationId) {
                await tx.reservation.deleteMany({ where: { id: bookingRequest.reservationId } });
                reservationId = null;
            }

            // Guard against two people deciding at the same time
            const { count } = await tx.bookingRequest.updateMany({
                where: { id: bookingRequest.id, status: bookingRequest.status },
                data: {
                    status: nextStatus[action],
                    hostMessage,
                    decidedAt: new Date(),
                    ...(action !== 'cancel' && { answeredAt: new Date() }), // for the reply time guests see
                    reservationId,
                    ...(payment || {}),
                    ...(cancellation || {}),
                },
            });
            if (count !== 1) {
                throw new ActionError('This request was just updated. Refresh and try again.', 409);
            }

            return { ...bookingRequest, status: nextStatus[action], hostMessage, reservationId, ...(payment || {}), ...(cancellation || {}) };
        });

        // A door code already queued for today must not go out for a cancelled stay
        const codeStopped = action !== 'cancel' || (await cancelScheduledCheckInEmail(updated));

        // The payment page must not take money for a cancelled booking
        if (action === 'cancel') after(() => closeCardCheckouts(updated.id));

        // Tell the other hosts, so nobody decides twice
        after(async () => {
            const decidedBy = currentUser.name || currentUser.email || 'A host';
            const status = updated.status as 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
            await notifyHosts(
                decisionTitle(decidedBy, status, updated.guestName),
                createHostDecisionEmail({
                    decidedBy,
                    status,
                    guestName: updated.guestName,
                    listingTitle: updated.listing.title,
                    startDate: updated.startDate,
                    endDate: updated.endDate,
                    reference: updated.paymentReference,
                    totalPrice: updated.totalPrice,
                    cancelledBy: updated.cancelledBy,
                    refundAmount: updated.refundAmount,
                }),
                null,
                currentUser.email
            );
        });

        // Tell the guest (best effort; the decision is saved either way)
        let emailSent = false;
        try {
            const emailData = await resend.emails.send({
                from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                to: [updated.guestEmail],
                replyTo: await getNotificationEmails(currentUser.email),
                subject: `Booking request ${updated.status.toLowerCase()} - ${updated.listing.title}`,
                html: createBookingDecisionEmail({
                    guestName: updated.guestName,
                    listingTitle: updated.listing.title,
                    imageSrc: updated.listing.imageSrc,
                    checkInDate: formatUkDate(updated.startDate),
                    checkOutDate: formatUkDate(updated.endDate),
                    nights: updated.nights,
                    guestCount: updated.guestCount,
                    totalPrice: updated.totalPrice,
                    status: updated.status as 'ACCEPTED' | 'DECLINED' | 'CANCELLED',
                    hostMessage: updated.hostMessage,
                    // Cancelling a paid booking: what they paid and get back (#57, #60)
                    cancelledBy: updated.cancelledBy as 'guest' | 'host' | null,
                    refundAmount: updated.refundAmount,
                    paidAmount: updated.status === 'CANCELLED' && updated.paymentStatus === PAYMENT_STATUS.PAID
                        ? updated.totalPrice
                        : null,
                    payment: updated.status === 'ACCEPTED' && updated.paymentReference
                        ? {
                            reference: updated.paymentReference,
                            bank: getBankDetails(),
                            payUrl: cardPaymentsOn() ? payUrl(updated.id) : null,
                            dueBy: updated.paymentDueAt ? formatUkDate(updated.paymentDueAt) : null,
                        }
                        : null,
                }),
            });
            emailSent = !emailData.error;
            if (emailData.error) {
                console.error('Booking decision email error:', emailData.error);
            }
        } catch (emailError) {
            console.error('Booking decision email error:', emailError);
        }

        return NextResponse.json({
            id: updated.id,
            status: updated.status,
            reservationId: updated.reservationId,
            emailSent,
            refundAmount: action === 'cancel' ? updated.refundAmount : null,
            doorCodeMayStillSend: !codeStopped,
        });
    } catch (error) {
        if (error instanceof ActionError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        // Write conflict: another booking on this listing was being accepted at the same time
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
            return NextResponse.json(
                { error: 'Another booking for this property was just updated. Refresh and try again.' },
                { status: 409 }
            );
        }
        console.error('Booking request update error:', error);
        return NextResponse.json({ error: 'Failed to update booking request' }, { status: 500 });
    }
}
