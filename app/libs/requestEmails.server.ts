import { formatUkDate } from './bookingRules';
import { createBookingRequestEmail, createRequestReceivedEmail } from './emailTemplates';
import { createMailer } from './mailer';
import { getNotificationEmails } from './notificationEmails.server';
import prisma from './prismadb';
import { forEachSafely } from './jobRuns';

const resend = createMailer();
const from = () => `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`;
const MINUTE = 60 * 1000;

/**
 * Emails the hosts about a new booking request, and tells the guest it arrived.
 * Each is ticked off once it has gone. Returns false if either couldn't be sent.
 */
export async function sendRequestEmails(requestId: string): Promise<boolean> {
    const request = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        include: { listing: { select: { title: true, imageSrc: true, user: { select: { email: true } } } } },
    });
    if (!request) return true;
    const { listing } = request;
    const hosts = await getNotificationEmails(listing.user.email);
    const checkInDate = formatUkDate(request.startDate);
    const checkOutDate = formatUkDate(request.endDate);
    const stay = { checkInDate, checkOutDate, nights: request.nights, guestCount: request.guestCount, totalPrice: request.totalPrice, extras: request.extras };
    // Answered already: "we've got your request" would only confuse
    const waiting = request.status === 'PENDING';

    const toHosts = async () => {
        if (!request.hostEmailPending) return;
        if (waiting && hosts.length) {
            const { error } = await resend.emails.send({
                from: from(),
                to: hosts,
                replyTo: [request.guestEmail],
                subject: `New Booking Request - ${listing.title} - ${checkInDate}`,
                html: createBookingRequestEmail({
                    listing: { title: listing.title },
                    guest: { name: request.guestName, email: request.guestEmail, phone: request.guestPhone },
                    booking: stay,
                    message: request.message ?? undefined,
                }),
            });
            if (error) throw error;
        }
        await prisma.bookingRequest.update({ where: { id: request.id }, data: { hostEmailPending: false } });
    };
    const toGuest = async () => {
        if (!request.guestEmailPending) return;
        if (waiting) {
            const { error } = await resend.emails.send({
                from: from(),
                to: [request.guestEmail],
                replyTo: hosts,
                subject: `Booking request received - ${listing.title}`,
                html: createRequestReceivedEmail({ guestName: request.guestName, listingTitle: listing.title, imageSrc: listing.imageSrc, ...stay }),
            });
            if (error) throw error;
        }
        await prisma.bookingRequest.update({ where: { id: request.id }, data: { guestEmailPending: false } });
    };

    const results = await Promise.allSettled([toHosts(), toGuest()]);
    for (const result of results) {
        if (result.status === 'rejected') console.error('Booking request email error:', result.reason);
    }
    return results.every((result) => result.status === 'fulfilled');
}

/** Tries again to send request emails that failed. Returns how many requests are now done. */
export async function sendPendingRequestEmails(now = new Date()): Promise<number> {
    const waiting = await prisma.bookingRequest.findMany({
        where: {
            OR: [{ hostEmailPending: true }, { guestEmailPending: true }],
            // Not one being sent right now, and not a guest's wrong address for ever
            createdAt: { lt: new Date(now.getTime() - 5 * MINUTE), gte: new Date(now.getTime() - 3 * 24 * 60 * MINUTE) },
        },
        select: { id: true },
    });
    let sent = 0;
    await forEachSafely(waiting, async ({ id }) => {
        if (!(await sendRequestEmails(id))) throw new Error('A booking request email could not be sent');
        sent++;
    });
    return sent;
}
