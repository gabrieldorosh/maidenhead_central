import { getNotificationEmails } from './notificationEmails.server';
import { Resend } from 'resend';

import prisma from './prismadb';
import { formatUkDate } from './bookingRules';
import { checkInEmailBlocker, CheckInBlocker, isHostReminderDue } from './checkIn';
import { decryptDoorCode } from './doorCode';
import { createCheckInEmail, createHostLockboxReminderEmail } from './emailTemplates';
import { isPaid } from './payments';

const resend = new Resend(process.env.RESEND_API_KEY);

const from = () => `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`;
const siteUrl = () => (process.env.NEXTAUTH_URL || 'https://maidenhead-central.vercel.app').replace(/\/$/, '');

export type SendResult =
    | { sent: true }
    | { sent: false; reason: CheckInBlocker | 'not-found' | 'email-failed' };

/**
 * Sends the guest their check-in email (door code, address, Wi-Fi) if it's
 * due: from 30 minutes before the home's check-in time. With `resend`, sends
 * again even if it already went out (host's "Resend" button) and at any time
 * on check-in day, but still never before that day or before payment.
 */
export async function sendCheckInEmailIfDue(
    requestId: string,
    { resend: isResend = false, now = new Date() }: { resend?: boolean; now?: Date } = {}
): Promise<SendResult> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { include: { guestInfo: true, user: { select: { email: true } } } } },
    });
    if (!request) return { sent: false, reason: 'not-found' };

    const blocker = checkInEmailBlocker(
        { ...request, checkInEmailSentAt: isResend ? null : request.checkInEmailSentAt },
        now,
        // 30 minutes before the home's check-in time; the host's Send button works any time that day
        { checkInTime: request.listing.guestInfo?.checkInTime, anyTimeOnTheDay: isResend }
    );
    if (blocker) return { sent: false, reason: blocker };

    // Claim the send so the daily job and a host action can't both send it.
    // Bookings never sent one have no checkInEmailSentAt field at all, and on
    // MongoDB a null filter doesn't match a missing field, so check for both.
    if (!isResend) {
        const { count } = await prisma.bookingRequest.updateMany({
            where: { id: request.id, OR: [{ checkInEmailSentAt: null }, { checkInEmailSentAt: { isSet: false } }] },
            data: { checkInEmailSentAt: now },
        });
        if (count !== 1) return { sent: false, reason: 'already-sent' };
    }

    try {
        const { error } = await resend.emails.send({
            from: from(),
            to: [request.guestEmail],
            replyTo: request.listing.user.email ? [request.listing.user.email] : undefined,
            subject: `Your check-in details - ${request.listing.title}`,
            html: createCheckInEmail({
                guestName: request.guestName,
                listingTitle: request.listing.title,
                checkInDate: formatUkDate(request.startDate),
                checkOutDate: formatUkDate(request.endDate),
                doorCode: decryptDoorCode(request.doorCodeEncrypted!),
                reference: request.paymentReference,
                info: request.listing.guestInfo,
            }),
        });
        if (error) throw error;
    } catch (error) {
        console.error('Check-in email error:', error);
        if (!isResend) {
            // Let the next run try again
            await prisma.bookingRequest.updateMany({
                where: { id: request.id, checkInEmailSentAt: now },
                data: { checkInEmailSentAt: null },
            });
        }
        return { sent: false, reason: 'email-failed' };
    }

    if (isResend) {
        await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInEmailSentAt: now } });
    }
    return { sent: true };
}

/** Emails the host to set the lockbox, from the day before check-in. */
export async function sendHostReminderIfDue(requestId: string, now = new Date()): Promise<boolean> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { include: { user: { select: { email: true } } } } },
    });
    if (!request || !isHostReminderDue(request, now)) return false;
    const notify = await getNotificationEmails(request.listing.user.email);
    if (!notify.length) return false;

    const { count } = await prisma.bookingRequest.updateMany({
        // Null or missing (see the check-in email claim above)
        where: { id: request.id, OR: [{ hostReminderSentAt: null }, { hostReminderSentAt: { isSet: false } }] },
        data: { hostReminderSentAt: now },
    });
    if (count !== 1) return false;

    try {
        const { error } = await resend.emails.send({
            from: from(),
            to: notify,
            subject: `Set the lockbox: ${request.guestName} checks in ${formatUkDate(request.startDate)}`,
            html: createHostLockboxReminderEmail({
                listingTitle: request.listing.title,
                guestName: request.guestName,
                checkInDate: formatUkDate(request.startDate),
                doorCode: request.doorCodeEncrypted ? decryptDoorCode(request.doorCodeEncrypted) : null,
                paid: isPaid(request),
                requestsUrl: `${siteUrl()}/requests`,
            }),
        });
        if (error) throw error;
        return true;
    } catch (error) {
        console.error('Host lockbox reminder error:', error);
        await prisma.bookingRequest.updateMany({
            where: { id: request.id, hostReminderSentAt: now },
            data: { hostReminderSentAt: null },
        });
        return false;
    }
}
