import { after, NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import { ActionError, actionFailed, airbnbUnchecked, emailDetails, emailGuest, howToPay, readMessage } from '@/app/libs/bookingActions.server';
import { closeCardCheckouts, settleCardPayments } from '@/app/libs/cardPayments.server';
import { cancelScheduledCheckInEmail } from '@/app/libs/checkInEmail';
import { createBookingDecisionEmail } from '@/app/libs/emailTemplates';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { createHostDecisionEmail, decisionTitle } from '@/app/libs/hostEmails';
import { notifyHosts } from '@/app/libs/notifyHosts';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import prisma from '@/app/libs/prismadb';
import { cancelScheduledStayEmail } from '@/app/libs/stayEmails.server';
import { accept, cancel, decline, findBooking } from './decisions';

const decide = { accept, decline, cancel };

/**
 * Host decides on a booking request: accept, decline or cancel.
 * Body: { action: 'accept' | 'decline' | 'cancel', message?: string }
 * Accepting checks the home's Airbnb calendar first. If that can't be read it
 * stops with code "calendar-unchecked"; send skipCalendarCheck: true to accept anyway.
 * Cancelling a paid booking needs cancelledBy: 'guest' | 'host', and for a guest
 * requestedOn: 'YYYY-MM-DD', the day they asked, which decides the refund.
 */
export async function PATCH(
    httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    const body = (await httpRequest.json().catch(() => null)) ?? {};
    const action = body.action as keyof typeof decide;
    if (!Object.hasOwn(decide, action)) {
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    if (action === 'accept' && request.status === 'PENDING' && body.skipCalendarCheck !== true) {
        const unchecked = await airbnbUnchecked(request.listingId);
        if (unchecked) return unchecked;
    }
    // A card payment made moments ago has to be refunded, so look before cancelling
    if (action === 'cancel') {
        await settleCardPayments(request.id, { defer: after }).catch((error) => console.error('Card payment check error:', error));
    }

    try {
        const booking = await prisma.$transaction(async (tx) => {
            const before = await findBooking(tx, request.id);
            const canDecide = before.status === 'PENDING' || (action === 'cancel' && before.status === 'ACCEPTED');
            if (!canDecide) throw new ActionError(`This request is already ${before.status.toLowerCase()}`, 409);

            const changes = {
                hostMessage: readMessage(body.message),
                decidedAt: new Date(),
                ...(await decide[action](tx, before, body)),
            };
            const { count } = await tx.bookingRequest.updateMany({
                // Not if someone else decided since it was read
                where: { id: before.id, status: before.status },
                data: changes,
            });
            if (count !== 1) throw new ActionError('This request was just updated. Refresh and try again.', 409);
            return { ...before, ...changes };
        });

        const cancelled = booking.status === 'CANCELLED';
        // A door code already queued for today must not go out for a cancelled stay
        const codeStopped = !cancelled || (await cancelScheduledCheckInEmail(booking));
        if (cancelled) {
            await cancelScheduledStayEmail(booking);
            // The payment page must not take money for a cancelled booking
            after(() => closeCardCheckouts(booking.id));
        }

        const host = await getCurrentUser();
        const decision = {
            status: booking.status as 'ACCEPTED' | 'DECLINED' | 'CANCELLED',
            cancelledBy: booking.cancelledBy as 'guest' | 'host' | null,
            refundAmount: booking.refundAmount,
        };

        // Tell the other hosts, so nobody decides twice
        after(async () => {
            const decidedBy = host?.name || host?.email || 'A host';
            await notifyHosts(
                decisionTitle(decidedBy, decision.status, booking.guestName),
                createHostDecisionEmail({
                    ...decision,
                    decidedBy,
                    guestName: booking.guestName,
                    listingTitle: booking.listing.title,
                    startDate: booking.startDate,
                    endDate: booking.endDate,
                    reference: booking.paymentReference,
                    totalPrice: booking.totalPrice,
                }),
                null,
                host?.email
            );
        });

        const emailSent = await emailGuest(booking, host?.email, `Booking request ${booking.status.toLowerCase()}`, createBookingDecisionEmail({
            ...emailDetails(booking),
            ...decision,
            hostMessage: booking.hostMessage,
            paidAmount: cancelled && booking.paymentStatus === PAYMENT_STATUS.PAID ? booking.totalPrice : null,
            payment: booking.status === 'ACCEPTED' ? howToPay(booking) : null,
        }));

        return NextResponse.json({
            id: booking.id,
            status: booking.status,
            reservationId: booking.reservationId,
            emailSent,
            refundAmount: cancelled ? booking.refundAmount : null,
            doorCodeMayStillSend: !codeStopped,
        });
    } catch (error) {
        return actionFailed(error,
            'These dates now clash with another reservation. Decline the request or contact the guest.',
            'Failed to update booking request');
    }
}
