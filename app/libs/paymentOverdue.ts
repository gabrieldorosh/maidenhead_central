import { formatUkDate } from './bookingRules';
import { createPaymentOverdueEmail } from './hostEmails';
import { notifyHosts } from './notifyHosts';
import { amountDue, isPaymentOverdue, PAYMENT_STATUS } from './payments';
import prisma from './prismadb';

/**
 * Tells the hosts, once, that a booking is past its payment date. Nothing is
 * cancelled: the money may have arrived without being marked as paid, so the
 * host checks the bank and decides.
 */
export async function sendPaymentOverdueNoticeIfDue(requestId: string, now = new Date()): Promise<boolean> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { include: { user: { select: { email: true } } } } },
    });
    if (!request || request.paymentOverdueNoticeAt || !isPaymentOverdue(request, now)) return false;

    // Null or missing: on MongoDB a null filter doesn't match a missing field
    const { count } = await prisma.bookingRequest.updateMany({
        where: {
            id: request.id,
            status: 'ACCEPTED',
            paymentStatus: PAYMENT_STATUS.AWAITING,
            OR: [{ paymentOverdueNoticeAt: null }, { paymentOverdueNoticeAt: { isSet: false } }],
        },
        data: { paymentOverdueNoticeAt: now },
    });
    if (count !== 1) return false;

    const sent = await notifyHosts(
        `Payment overdue: ${request.guestName}, ${formatUkDate(request.startDate)}`,
        createPaymentOverdueEmail({
            guestName: request.guestName,
            listingTitle: request.listing.title,
            startDate: request.startDate,
            endDate: request.endDate,
            reference: request.paymentReference,
            amount: amountDue(request),
            dueAt: request.paymentDueAt!,
            guestEmail: request.guestEmail,
            guestPhone: request.guestPhone,
        }),
        request.listing.user.email
    );
    if (!sent) {
        // Let the next run try again
        await prisma.bookingRequest.updateMany({ where: { id: request.id, paymentOverdueNoticeAt: now }, data: { paymentOverdueNoticeAt: null } });
    }
    return sent;
}
