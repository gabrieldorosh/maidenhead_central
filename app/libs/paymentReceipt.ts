import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import { createMailer } from '@/app/libs/mailer';

import prisma from './prismadb';
import { formatUkDate } from './bookingRules';
import { createPaymentReceiptEmail } from './emailTemplates';
import { isPaid } from './payments';

const resend = createMailer();

export type ReceiptResult =
    | { sent: true }
    | { sent: false; reason: 'not-found' | 'not-paid' | 'already-sent' | 'email-failed' };

/**
 * Emails the guest a receipt once their payment is marked as received (#60).
 * Sent once per booking: marking it unpaid and paid again doesn't send another.
 */
export async function sendPaymentReceipt(requestId: string, now = new Date()): Promise<ReceiptResult> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { select: { title: true, imageSrc: true, guestInfo: { select: { address: true, checkInTime: true, checkOutTime: true, arrivalInstructions: true, houseRules: true, charges: true, petsAllowed: true } }, user: { select: { email: true } } } } },
    });
    if (!request) return { sent: false, reason: 'not-found' };
    if (request.status !== 'ACCEPTED' || !isPaid(request)) return { sent: false, reason: 'not-paid' };
    if (request.receiptSentAt) return { sent: false, reason: 'already-sent' };

    // Claim the send so two clicks can't send two receipts. Older bookings
    // have no receiptSentAt field at all, and on MongoDB "null" doesn't match
    // a missing field, so check for both.
    const { count } = await prisma.bookingRequest.updateMany({
        where: { id: request.id, OR: [{ receiptSentAt: null }, { receiptSentAt: { isSet: false } }] },
        data: { receiptSentAt: now },
    });
    if (count !== 1) return { sent: false, reason: 'already-sent' };

    try {
        const { error } = await resend.emails.send({
            from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
            to: [request.guestEmail],
            replyTo: await getNotificationEmails(request.listing.user.email),
            subject: `Payment received - ${request.listing.title}`,
            html: createPaymentReceiptEmail({
                guestName: request.guestName,
                listingTitle: request.listing.title,
                imageSrc: request.listing.imageSrc,
                checkInDate: formatUkDate(request.startDate),
                checkOutDate: formatUkDate(request.endDate),
                nights: request.nights,
                guestCount: request.guestCount,
                amount: request.totalPrice,
                reference: request.paymentReference,
                paidOn: formatUkDate(request.paidAt ?? now),
                stay: request.listing.guestInfo,
            }),
        });
        if (error) throw error;
        return { sent: true };
    } catch (error) {
        console.error('Payment receipt email error:', error);
        // Let the host try again by marking it paid again
        await prisma.bookingRequest.updateMany({
            where: { id: request.id, receiptSentAt: now },
            data: { receiptSentAt: null },
        });
        return { sent: false, reason: 'email-failed' };
    }
}
