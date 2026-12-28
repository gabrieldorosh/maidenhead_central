import { createMailer } from '@/app/libs/mailer';
import { siteUrl } from '@/app/libs/siteUrl';
import { reviewUrl } from './reviewLink';

import prisma from './prismadb';
import { formatUkDate } from './bookingRules';
import { createCheckoutReminderEmail, createPreArrivalEmail, createThankYouEmail } from './emailTemplates';
import { getNotificationEmails } from './notificationEmails.server';
import { DIRECT_BOOKING_DISCOUNT_PERCENT } from './pricing';
import { isStayEmailDue, stayEmailLaterToday, StayEmailKind } from './stayEmails';

const resend = createMailer();
const from = () => `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`;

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
    const laterToday = resend.emails.cancel ? stayEmailLaterToday(kind, request, now, options) : null;
    if (!laterToday && !isStayEmailDue(kind, request, now, options)) return false;

    const field = SENT_FIELD[kind];
    // Null or missing: older bookings don't have the field at all (MongoDB)
    const { count } = await prisma.bookingRequest.updateMany({
        where: { id: request.id, OR: [{ [field]: null }, { [field]: { isSet: false } }] },
        data: { [field]: now },
    });
    if (count !== 1) return false;

    const common = {
        guestName: request.guestName,
        listingTitle: request.listing.title,
        checkInDate: formatUkDate(request.startDate),
        checkOutDate: formatUkDate(request.endDate),
    };
    const email =
        kind === 'pre-arrival'
            ? { subject: `Your stay is almost here - ${request.listing.title}`, html: createPreArrivalEmail({ ...common, reference: request.paymentReference, info }) }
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

    try {
        const { error } = await resend.emails.send({
            from: from(),
            to: [request.guestEmail],
            replyTo: await getNotificationEmails(request.listing.user.email),
            ...email,
            ...(laterToday ? { scheduledAt: laterToday.toISOString() } : {}),
        });
        if (error) throw error;
        return true;
    } catch (error) {
        console.error(`Stay email (${kind}) error:`, error);
        // Let the next run try again
        await prisma.bookingRequest.updateMany({ where: { id: request.id, [field]: now }, data: { [field]: null } });
        return false;
    }
}
