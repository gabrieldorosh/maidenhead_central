import prisma from './prismadb';
import { checkInEmailBlocker, clockLabel } from './checkIn';
import { decryptDoorCode } from './doorCode';
import { effectiveDoorCode } from './doorCodeFallback';
import { createTextProblemEmail } from './hostEmails';
import { notifyHosts } from './notifyHosts';
import { getArrivalPhone } from './arrivalPhone.server';
import { sendOnce } from './sendOnce';
import { getTextStatus, sendText, textsOn, ukMobile } from './smsWorks';
import { ukDateKey } from './ukTime';

// The door code by text, alongside the check-in email (checkInEmail.ts). It's
// sent when it's due rather than queued, so a booking that's cancelled, unpaid
// or given a new code never has an old text waiting to go out.

const MINUTE = 60_000;
// Past this, the guest has had the email for a while and is most likely inside.
// It also stops guests already staying being texted when texts are switched on.
const TOO_LATE_AFTER = 120 * MINUTE;
// Not delivered by about check-in time: the hosts are told. Checked every 15
// minutes, so a little under 30 catches the second check.
const GIVE_UP_AFTER = 25 * MINUTE;

export function doorCodeText({ home, code, checkInTime, today, phone }: {
    home: string;
    code: string;
    checkInTime?: string | null;
    today: boolean; // it's check-in day
    phone: string | null; // to ring about problems
}): string {
    const from = clockLabel(checkInTime);
    return [
        `Maidenhead Central: your door code for ${home} is ${code}.`,
        today && from ? `Check-in is from ${from} today.` : '',
        phone ? `Any problems, call ${phone}. You can't reply to this text.` : "Any problems, reply to our check-in email. You can't reply to this text.",
    ].filter(Boolean).join(' ');
}

/**
 * Texts the guest their door code if it's due, and tells the hosts if it can't
 * be sent. With `resend`, sends again even if it already went. Never throws:
 * the email is what counts, and mustn't be held up by this.
 */
export async function sendCheckInTextIfDue(
    requestId: string,
    { resend = false, now = new Date() }: { resend?: boolean; now?: Date } = {}
): Promise<boolean> {
    if (!textsOn()) return false;
    try {
        const request = await prisma.bookingRequest.findUnique({
            where: { id: requestId },
            include: { listing: { select: { title: true, guestInfo: { select: { checkInTime: true } }, user: { select: { email: true } } } } },
        });
        const to = ukMobile(request?.guestPhone);
        if (!request || !to) return false;

        const doorCode = await effectiveDoorCode(request);
        const checkInTime = request.listing.guestInfo?.checkInTime;
        const blocker = checkInEmailBlocker(
            { ...request, doorCodeEncrypted: doorCode.encrypted, checkInEmailSentAt: resend ? null : request.checkInTextSentAt },
            now,
            { checkInTime, anyTimeOnTheDay: resend }
        );
        if (blocker) return false;
        const emailedAt = request.checkInEmailSentAt ?? request.checkInEmailScheduledFor;
        if (!resend && emailedAt && now.getTime() - emailedAt.getTime() > TOO_LATE_AFTER) return false;

        const content = doorCodeText({
            home: request.listing.title,
            code: decryptDoorCode(doorCode.encrypted!),
            checkInTime,
            today: ukDateKey(now) === ukDateKey(request.startDate),
            phone: await getArrivalPhone(),
        });
        const send = async () => {
            const checkInTextId = await sendText(to, content);
            await prisma.bookingRequest.update({
                where: { id: request.id },
                data: { checkInTextSentAt: now, checkInTextId, checkInTextStatus: 'SENT' },
            });
        };
        if (resend) {
            // A new text, so the hosts should hear if this one has a problem
            await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInTextAlertAt: null } });
            try {
                await send();
                return true;
            } catch (error) {
                console.error('Door code text error:', error);
            }
        } else {
            const result = await sendOnce(request.id, 'checkInTextSentAt', now, send);
            if (result !== 'email-failed') return result === 'sent';
        }
        await reportProblem(request, now);
    } catch (error) {
        console.error(`Door code text failed (booking ${requestId}):`, error);
    }
    return false;
}

/** Looks up whether recent texts arrived, and tells the hosts about any that didn't. */
export async function checkTextsArrived(now = new Date()): Promise<{ arrived: number; problems: number }> {
    const counts = { arrived: 0, problems: 0 };
    if (!textsOn()) return counts;
    const waiting = await prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', checkInTextStatus: 'SENT', checkInTextSentAt: { not: null } },
        include: { listing: { select: { title: true, user: { select: { email: true } } } } },
    });
    for (const request of waiting) {
        if (!request.checkInTextId) continue;
        const status = await getTextStatus(request.checkInTextId).catch((error) => {
            console.error('Text status error:', error);
            return 'UNKNOWN';
        });
        const givenUp = ['UNDELIVERABLE', 'EXPIRED', 'REJECTED'].includes(status)
            || now.getTime() - request.checkInTextSentAt!.getTime() >= GIVE_UP_AFTER;
        if (status !== 'DELIVERED' && !givenUp) continue;

        // Only if it's still the same text: a host may have just sent it again
        const { count } = await prisma.bookingRequest.updateMany({
            where: { id: request.id, checkInTextId: request.checkInTextId },
            data: { checkInTextStatus: status === 'DELIVERED' ? 'DELIVERED' : 'FAILED' },
        });
        if (count !== 1) continue;
        if (status === 'DELIVERED') counts.arrived++;
        else {
            counts.problems++;
            await reportProblem(request, now);
        }
    }
    return counts;
}

type Stay = {
    id: string; guestName: string; guestPhone: string; checkInEmailSentAt: Date | null; checkInEmailScheduledFor: Date | null;
    listing: { title: string; user: { email: string | null } };
};

// Emails the hosts so one of them can ring the guest, once per booking
async function reportProblem(request: Stay, now: Date): Promise<void> {
    await prisma.bookingRequest.update({ where: { id: request.id }, data: { checkInTextStatus: 'FAILED' } });
    const emailed = !!request.checkInEmailSentAt || (!!request.checkInEmailScheduledFor && request.checkInEmailScheduledFor <= now);
    await sendOnce(request.id, 'checkInTextAlertAt', now, () => notifyHosts(
        `Door code text may not have arrived: ${request.guestName}`,
        createTextProblemEmail({ guestName: request.guestName, guestPhone: request.guestPhone, listingTitle: request.listing.title, emailed }),
        request.listing.user.email
    ));
}
