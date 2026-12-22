import { escapeHtml, formatUkDate } from './bookingRules';
import { formatPounds } from './money';
import { notifyHosts } from './notifyHosts';
import { isPaymentOverdue, PAYMENT_STATUS } from './payments';
import prisma from './prismadb';
import { siteUrl } from './siteUrl';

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
        `<p>${escapeHtml(request.guestName)}'s payment for ${escapeHtml(request.listing.title)} was due by ${escapeHtml(formatUkDate(request.paymentDueAt!))} and isn't marked as received.</p>
        <p>Amount: <strong>${formatPounds(request.totalPrice)}</strong><br>Reference: <strong>${escapeHtml(request.paymentReference)}</strong><br>Stay: ${escapeHtml(formatUkDate(request.startDate))} to ${escapeHtml(formatUkDate(request.endDate))}</p>
        <p>Check your bank. If it's there, mark the booking as paid. If not, contact the guest (${escapeHtml(request.guestEmail)}, ${escapeHtml(request.guestPhone)}) or cancel the booking. It stays booked until you do.</p>
        <p><a href="${siteUrl()}/bookings">Open bookings</a></p>`,
        request.listing.user.email
    );
    if (!sent) {
        // Let the next run try again
        await prisma.bookingRequest.updateMany({ where: { id: request.id, paymentOverdueNoticeAt: now }, data: { paymentOverdueNoticeAt: null } });
    }
    return sent;
}
