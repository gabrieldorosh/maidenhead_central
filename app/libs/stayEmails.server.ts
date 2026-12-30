import { sendEmail } from '@/app/libs/sendEmail';
import { createMailer } from '@/app/libs/mailer';
import { siteUrl } from '@/app/libs/siteUrl';
import { reviewUrl } from './reviewLink';

import prisma from './prismadb';
import { getArrivalPhone } from './arrivalPhone.server';
import { formatUkDate } from './bookingRules';
import { createCheckoutReminderEmail, createPreArrivalEmail, createThankYouEmail } from './emailTemplates';
import { getNotificationEmails } from './notificationEmails.server';
import { DIRECT_BOOKING_DISCOUNT_PERCENT } from './pricing';
import { sendOnce } from './sendOnce';
import { isStayEmailDue, stayEmailLaterToday, StayEmailKind } from './stayEmails';

const SENT_FIELD = {
    'pre-arrival': 'preArrivalSentAt',
    'checkout-reminder': 'checkoutReminderSentAt',
    'thank-you': 'thankYouSentAt',
} as const;

/** Sends one of the stay emails if it's due, claiming it first so it only goes once. */
export async function sendStayEmailIfDue(kind: StayEmailKind, requestId: string, now = new Date()): Promise<boolean> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { include: { guestInfo: true, user: { select: { email: true } } } } },
    });
    if (!request) return false;
    const info = request.listing.guestInfo;
    const options = { checkOutTime: info?.checkOutTime };
    // Later today: hand it to Resend now, to send at that time
    const laterToday = createMailer().emails.cancel ? stayEmailLaterToday(kind, request, now, options) : null;
    if (!laterToday && !isStayEmailDue(kind, request, now, options)) return false;

    const common = {
        guestName: request.guestName,
        listingTitle: request.listing.title,
        checkInDate: formatUkDate(request.startDate),
        checkOutDate: formatUkDate(request.endDate),
    };
    const email =
        kind === 'pre-arrival'
            ? { subject: `Your stay is almost here - ${request.listing.title}`, html: createPreArrivalEmail({ ...common, phone: await getArrivalPhone(), reference: request.paymentReference, info }) }
            : kind === 'checkout-reminder'
                ? {
                    subject: `Check-out tomorrow - ${request.listing.title}`,
                    html: createCheckoutReminderEmail({
                        ...common, checkOutTime: info?.checkOutTime, checkoutNotes: info?.checkoutNotes,
                        siteUrl: siteUrl(), discountPercent: DIRECT_BOOKING_DISCOUNT_PERCENT,
                    }),
                }
                : {
                    subject: `Thank you for staying - ${request.listing.title}`,
                    html: createThankYouEmail({ ...common, thankYouNote: info?.thankYouNote, reviewUrl: reviewUrl(request.id), siteUrl: siteUrl(), discountPercent: DIRECT_BOOKING_DISCOUNT_PERCENT }),
                };

    let emailId: string | undefined;
    const result = await sendOnce(request.id, SENT_FIELD[kind], now, async () => {
        emailId = await sendEmail({
            to: [request.guestEmail],
            replyTo: await getNotificationEmails(request.listing.user.email),
            ...email,
            ...(laterToday ? { scheduledAt: laterToday.toISOString() } : {}),
        });
    });
    // So it can be stopped if the stay is cancelled or moved before then. One
    // is enough: no two stay emails go out on the same day.
    if (result === 'sent' && laterToday && emailId) {
        await prisma.bookingRequest.update({
            where: { id: request.id },
            data: { stayEmailScheduledFor: laterToday, stayEmailScheduledId: emailId },
        });
    }
    return result === 'sent';
}

/** Stops a stay email queued for later today, once the stay is cancelled or moved. Never throws. */
export async function cancelScheduledStayEmail(
    request: { stayEmailScheduledFor?: Date | null; stayEmailScheduledId?: string | null },
    now = new Date()
): Promise<void> {
    const { stayEmailScheduledFor: goesAt, stayEmailScheduledId: emailId } = request;
    if (!goesAt || goesAt <= now || !emailId) return;
    try {
        const { error } = (await createMailer().emails.cancel?.(emailId)) ?? {};
        if (error) throw error;
    } catch (error) {
        console.error('Could not stop a scheduled stay email:', error);
    }
}
