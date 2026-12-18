import { getNotificationEmails } from './notificationEmails.server';
import { formatPounds } from './money';
import { Resend } from 'resend';

import prisma from './prismadb';
import { escapeHtml, formatUkDate } from './bookingRules';
import { createBookingDecisionEmail } from './emailTemplates';
import { isPaymentOverdue, PAYMENT_STATUS } from './payments';

const resend = new Resend(process.env.RESEND_API_KEY);
const from = () => `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`;

/**
 * Cancels an accepted booking whose payment deadline has passed: frees the
 * dates and emails the guest and the host. Safe to call repeatedly; only
 * acts if the booking is still unpaid and overdue at that moment.
 */
export async function autoCancelIfOverdue(requestId: string, now = new Date()): Promise<boolean> {
    const cancelled = await prisma.$transaction(async (tx) => {
        const request = await tx.bookingRequest.findUnique({
            where: { id: requestId },
            include: { listing: { include: { user: { select: { email: true } } } } },
        });
        if (!request || !isPaymentOverdue(request, now)) return null;

        const hostMessage = `Payment wasn't received by ${formatUkDate(request.paymentDueAt!)}, so this booking was cancelled automatically and the dates were released.`;

        // Only if nothing changed since we read it (e.g. the host marking it paid)
        const { count } = await tx.bookingRequest.updateMany({
            where: { id: request.id, status: 'ACCEPTED', paymentStatus: PAYMENT_STATUS.AWAITING },
            data: { status: 'CANCELLED', hostMessage, decidedAt: now, reservationId: null },
        });
        if (count !== 1) return null;

        if (request.reservationId) {
            await tx.reservation.deleteMany({ where: { id: request.reservationId } });
        }
        return { ...request, hostMessage };
    });

    if (!cancelled) return false;

    const details = {
        guestName: cancelled.guestName,
        listingTitle: cancelled.listing.title,
        checkInDate: formatUkDate(cancelled.startDate),
        checkOutDate: formatUkDate(cancelled.endDate),
        nights: cancelled.nights,
        guestCount: cancelled.guestCount,
        totalPrice: cancelled.totalPrice,
        discountAmount: cancelled.discountAmount,
                    offersAmount: cancelled.offersAmount,
                    offerSummary: cancelled.offerSummary,
                    cleaningFee: cancelled.cleaningFee,
                    extras: cancelled.extras,
        status: 'CANCELLED' as const,
        hostMessage: cancelled.hostMessage,
    };

    try {
        await resend.emails.send({
            from: from(),
            to: [cancelled.guestEmail],
            replyTo: cancelled.listing.user.email ? [cancelled.listing.user.email] : undefined,
            subject: `Booking cancelled - ${cancelled.listing.title}`,
            html: createBookingDecisionEmail(details),
        });
        const notify = await getNotificationEmails(cancelled.listing.user.email);
        if (notify.length) {
            await resend.emails.send({
                from: from(),
                to: notify,
                subject: `Unpaid booking cancelled: ${cancelled.guestName}, ${formatUkDate(cancelled.startDate)}`,
                html: `<p>${escapeHtml(cancelled.guestName)}'s booking at ${escapeHtml(cancelled.listing.title)} (${escapeHtml(details.checkInDate)} to ${escapeHtml(details.checkOutDate)}, ${formatPounds(cancelled.totalPrice)}, ref ${escapeHtml(cancelled.paymentReference)}) was cancelled automatically because payment wasn't marked as received by the deadline. The dates are free again and the guest has been emailed.</p><p>If they did pay, accept a new request for them and mark it paid.</p>`,
            });
        }
    } catch (error) {
        console.error('Auto-cancel email error:', error);
    }

    return true;
}
