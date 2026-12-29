import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import { sendEmail } from '@/app/libs/sendEmail';

import prisma from './prismadb';
import { formatUkDate } from './bookingRules';
import { createPaymentReceiptEmail } from './emailTemplates';
import { isPaid } from './payments';
import { sendOnce } from './sendOnce';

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

    const result = await sendOnce(request.id, 'receiptSentAt', now, async () => sendEmail({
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
    }));
    return result === 'sent' ? { sent: true } : { sent: false, reason: result };
}
