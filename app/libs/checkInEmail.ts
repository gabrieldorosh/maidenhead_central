import { siteUrl } from '@/app/libs/siteUrl';
import { getNotificationEmails } from './notificationEmails.server';
import { createMailer } from '@/app/libs/mailer';

import prisma from './prismadb';
import { formatUkDate } from './bookingRules';
import { getArrivalPhone } from './arrivalPhone.server';
import { sendCheckInTextIfDue } from './checkInText';
import { checkInEmailBlocker, CheckInBlocker, isHostReminderDue, sendInstantFor } from './checkIn';
import { ukDateKey } from './ukTime';
import { decryptDoorCode } from './doorCode';
import { effectiveDoorCode } from './doorCodeFallback';
import { createDoorCodeMayStillSendEmail, createNoDoorCodeEmail } from './hostEmails';
import { notifyHosts } from './notifyHosts';
import { createCheckInEmail, createHostLockboxReminderEmail } from './emailTemplates';
import { isPaid } from './payments';
import { sendEmail } from './sendEmail';
import { isEmpty, sendOnce } from './sendOnce';

const resend = createMailer();

export type SendResult =
    | { sent: true }
    | { sent: false; reason: CheckInBlocker | 'not-found' | 'email-failed' | 'scheduled' };

/**
 * Sends the guest their check-in email (door code, Wi-Fi; the address went with the payment receipt) if it's
 * due: from 30 minutes before the home's check-in time. With `resend`, sends
 * again even if it already went out (host's "Resend" button) and at any time
 * on check-in day, but still never before that day or before payment.
 *
 * Earlier on check-in day the email is handed to Resend to send at the right
 * minute, so it doesn't depend on a job of ours running on time. Cancelling,
 * marking unpaid or changing the code stops it (cancelScheduledCheckInEmail).
 *
 * The door code text goes at the same time, when texts are on. The result is
 * only about the email.
 */
export async function sendCheckInEmailIfDue(
    requestId: string,
    options: { resend?: boolean; now?: Date } = {}
): Promise<SendResult> {
    const result = await sendEmailIfDue(requestId, options);
    await sendCheckInTextIfDue(requestId, options);
    return result;
}

async function sendEmailIfDue(
    requestId: string,
    { resend: isResend = false, now = new Date() }: { resend?: boolean; now?: Date }
): Promise<SendResult> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { include: { guestInfo: true, user: { select: { email: true } } } } },
    });
    if (!request) return { sent: false, reason: 'not-found' };

    // No code of its own: the last guest's still opens the lockbox
    const doorCode = await effectiveDoorCode(request);
    const checkInTime = request.listing.guestInfo?.checkInTime;

    // Already with Resend: it has gone out, or will at the right time
    if (request.checkInEmailScheduledFor && !isResend) {
        if (request.checkInEmailScheduledFor > now) return { sent: false, reason: 'scheduled' };
        if (await scheduledEmailWentOut(request.checkInEmailScheduledId)) {
            await prisma.bookingRequest.update({
                where: { id: request.id },
                data: { checkInEmailSentAt: request.checkInEmailSentAt ?? request.checkInEmailScheduledFor, ...NOT_SCHEDULED },
            });
            return { sent: false, reason: 'already-sent' };
        }
        // Resend didn't send it, so carry on and send it now
        await prisma.bookingRequest.update({ where: { id: request.id }, data: NOT_SCHEDULED });
    }

    const blocker = checkInEmailBlocker(
        { ...request, doorCodeEncrypted: doorCode.encrypted, checkInEmailSentAt: isResend ? null : request.checkInEmailSentAt },
        now,
        // 30 minutes before the home's check-in time; the host's Send button works any time that day
        { checkInTime, anyTimeOnTheDay: isResend }
    );

    const phone = await getArrivalPhone();
    const email = () => ({
        to: [request.guestEmail],
        subject: `Your check-in details - ${request.listing.title}`,
        html: createCheckInEmail({
            guestName: request.guestName,
            listingTitle: request.listing.title,
            checkInDate: formatUkDate(request.startDate),
            checkOutDate: formatUkDate(request.endDate),
            doorCode: decryptDoorCode(doorCode.encrypted!),
            reference: request.paymentReference,
            info: request.listing.guestInfo,
            phone,
        }),
    });

    if (blocker === 'too-early' && !isResend && resend.emails.cancel && ukDateKey(now) === ukDateKey(request.startDate)) {
        const sendAt = sendInstantFor(request.startDate, checkInTime);
        // Claimed first, so two runs can't both queue it
        const { count } = await prisma.bookingRequest.updateMany({
            where: { id: request.id, ...isEmpty('checkInEmailScheduledFor') },
            // Kept on this booking too, so it's clear which code they were given
            data: { checkInEmailScheduledFor: sendAt, doorCodeEncrypted: doorCode.encrypted },
        });
        if (count !== 1) return { sent: false, reason: 'scheduled' };
        try {
            const emailId = await sendEmail({
                ...email(),
                replyTo: await getNotificationEmails(request.listing.user.email),
                scheduledAt: sendAt.toISOString(),
            });
            if (!emailId) throw new Error('No email id');
            await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInEmailScheduledId: emailId } });
            return { sent: false, reason: 'scheduled' };
        } catch (error) {
            console.error('Check-in email scheduling error:', error);
            await prisma.bookingRequest.update({ where: { id: request.id }, data: NOT_SCHEDULED });
            return { sent: false, reason: 'email-failed' };
        }
    }
    if (blocker) return { sent: false, reason: blocker };

    const send = async () => sendEmail({ ...email(), replyTo: await getNotificationEmails(request.listing.user.email) });
    if (!isResend) {
        const result = await sendOnce(request.id, 'checkInEmailSentAt', now, send);
        return result === 'sent' ? { sent: true } : { sent: false, reason: result };
    }

    // Sent by hand before the queued one: that one would be a second copy
    await cancelScheduledCheckInEmail(request);
    try {
        await send();
    } catch (error) {
        console.error('Check-in email error:', error);
        return { sent: false, reason: 'email-failed' };
    }
    await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInEmailSentAt: now } });
    return { sent: true };
}

const NOT_SCHEDULED = { checkInEmailScheduledFor: null, checkInEmailScheduledId: null };

// Whether Resend sent a scheduled email. If we can't tell, assume it did: the
// host can resend, and the guest shouldn't get two different-looking emails.
async function scheduledEmailWentOut(emailId: string | null): Promise<boolean> {
    if (!emailId) return false;
    if (!resend.emails.get) return true;
    try {
        const { data } = await resend.emails.get(emailId);
        return !['failed', 'canceled', 'suppressed'].includes(data?.last_event ?? '');
    } catch {
        return true;
    }
}

/**
 * Stops a door code email queued for later today. Returns false if it may
 * still go out, in which case the hosts are told so they can act on it.
 */
export async function cancelScheduledCheckInEmail(
    request: { id: string; guestName: string; checkInEmailScheduledFor?: Date | null; checkInEmailScheduledId?: string | null },
    now = new Date()
): Promise<boolean> {
    if (!request.checkInEmailScheduledFor || request.checkInEmailScheduledFor <= now) return true;
    try {
        if (!request.checkInEmailScheduledId || !resend.emails.cancel) throw new Error('No scheduled email id');
        const { error } = await resend.emails.cancel(request.checkInEmailScheduledId);
        if (error) throw error;
        await prisma.bookingRequest.update({ where: { id: request.id }, data: NOT_SCHEDULED });
        return true;
    } catch (error) {
        console.error('Could not stop a scheduled check-in email:', error);
        await notifyHosts(
            `Door code email may still go out: ${request.guestName}`,
            createDoorCodeMayStillSendEmail(request.guestName)
        );
        return false;
    }
}

/** After a home's check-in details change, re-queues today's emails so they carry the new ones. */
export async function refreshScheduledCheckInEmails(listingId: string, now = new Date()): Promise<void> {
    const queued = await prisma.bookingRequest.findMany({ where: { listingId, checkInEmailScheduledFor: { gt: now } } });
    for (const request of queued) {
        if (await cancelScheduledCheckInEmail(request, now)) await sendCheckInEmailIfDue(request.id, { now });
    }
}

/** Tells the hosts, once, that today's guest has paid but there's no code to send them. */
export async function sendNoDoorCodeAlertIfDue(requestId: string, now = new Date()): Promise<boolean> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { select: { title: true, user: { select: { email: true } } } } },
    });
    if (!request || request.status !== 'ACCEPTED' || !isPaid(request) || request.noDoorCodeAlertAt) return false;
    if (now >= request.endDate || ukDateKey(now) < ukDateKey(request.startDate)) return false;
    if ((await effectiveDoorCode(request)).encrypted) return false;

    const result = await sendOnce(request.id, 'noDoorCodeAlertAt', now, () => notifyHosts(
        `No door code for today's guest: ${request.guestName}`,
        createNoDoorCodeEmail(request.guestName, request.listing.title),
        request.listing.user.email
    ));
    return result === 'sent';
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

    const doorCode = await effectiveDoorCode(request);
    const result = await sendOnce(request.id, 'hostReminderSentAt', now, () => sendEmail({
        to: notify,
        subject: `Set the lockbox: ${request.guestName} checks in ${formatUkDate(request.startDate)}`,
        html: createHostLockboxReminderEmail({
            listingTitle: request.listing.title,
            guestName: request.guestName,
            checkInDate: formatUkDate(request.startDate),
            doorCode: doorCode.encrypted ? decryptDoorCode(doorCode.encrypted) : null,
            codeFromPrevious: doorCode.fromPrevious,
            paid: isPaid(request),
            requestsUrl: `${siteUrl()}/bookings`,
        }),
    }));
    return result === 'sent';
}
