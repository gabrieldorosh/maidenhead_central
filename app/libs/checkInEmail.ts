import { siteUrl } from '@/app/libs/siteUrl';
import { getNotificationEmails } from './notificationEmails.server';
import { createMailer } from '@/app/libs/mailer';

import prisma from './prismadb';
import { escapeHtml, formatUkDate } from './bookingRules';
import { checkInEmailBlocker, CheckInBlocker, isHostReminderDue, sendInstantFor, ukDateKey } from './checkIn';
import { decryptDoorCode } from './doorCode';
import { effectiveDoorCode } from './doorCodeFallback';
import { notifyHosts } from './notifyHosts';
import { createCheckInEmail, createHostLockboxReminderEmail } from './emailTemplates';
import { isPaid } from './payments';

const resend = createMailer();

const from = () => `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`;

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

    const email = () => ({
        from: from(),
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
        }),
    });

    if (blocker === 'too-early' && !isResend && resend.emails.cancel && ukDateKey(now) === ukDateKey(request.startDate)) {
        const sendAt = sendInstantFor(request.startDate, checkInTime);
        // Claimed first, so two runs can't both queue it
        const { count } = await prisma.bookingRequest.updateMany({
            where: { id: request.id, OR: [{ checkInEmailScheduledFor: null }, { checkInEmailScheduledFor: { isSet: false } }] },
            // Kept on this booking too, so it's clear which code they were given
            data: { checkInEmailScheduledFor: sendAt, doorCodeEncrypted: doorCode.encrypted },
        });
        if (count !== 1) return { sent: false, reason: 'scheduled' };
        try {
            const { data, error } = await resend.emails.send({
                ...email(),
                replyTo: await getNotificationEmails(request.listing.user.email),
                scheduledAt: sendAt.toISOString(),
            });
            if (error || !data?.id) throw error ?? new Error('No email id');
            await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInEmailScheduledId: data.id } });
            return { sent: false, reason: 'scheduled' };
        } catch (error) {
            console.error('Check-in email scheduling error:', error);
            await prisma.bookingRequest.update({ where: { id: request.id }, data: NOT_SCHEDULED });
            return { sent: false, reason: 'email-failed' };
        }
    }
    if (blocker) return { sent: false, reason: blocker };

    // Sent by hand before the queued one: that one would be a second copy
    if (isResend) await cancelScheduledCheckInEmail(request);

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
            ...email(),
            replyTo: await getNotificationEmails(request.listing.user.email),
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
            `<p>The booking for ${escapeHtml(request.guestName)} changed, but we couldn't stop the door code email queued for today. If they shouldn't get in with that code, change the lockbox code.</p>`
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

    const { count } = await prisma.bookingRequest.updateMany({
        where: { id: request.id, OR: [{ noDoorCodeAlertAt: null }, { noDoorCodeAlertAt: { isSet: false } }] },
        data: { noDoorCodeAlertAt: now },
    });
    if (count !== 1) return false;
    const sent = await notifyHosts(
        `No door code for today's guest: ${request.guestName}`,
        `<p>${escapeHtml(request.guestName)} checks in to ${escapeHtml(request.listing.title)} today and has paid, but there is no door code to send them.</p><p><a href="${siteUrl()}/bookings">Set the code on the Bookings page</a> and we'll email it to them.</p>`,
        request.listing.user.email
    );
    if (!sent) await prisma.bookingRequest.update({ where: { id: request.id }, data: { noDoorCodeAlertAt: null } });
    return sent;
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

    const doorCode = await effectiveDoorCode(request);
    try {
        const { error } = await resend.emails.send({
            from: from(),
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
