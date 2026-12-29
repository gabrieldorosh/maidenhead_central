import { NextResponse } from 'next/server';

import { formatUkDate } from './bookingRules';
import { syncListingCalendars } from './calendarFreshness';
import { DatesTakenError, isWriteConflict } from './holdDates';
import { getNotificationEmails } from './notificationEmails.server';
import { payUrl } from './payLink';
import { getBankDetails } from './payments';
import { sendEmail } from './sendEmail';
import { cardPaymentsOn } from './sumup';

// Shared by the two things a host does to a booking: answering or cancelling
// it, and moving it to other dates.

/** Stops an action, with the reason to show the host */
export class ActionError extends Error {
    constructor(message: string, public status: number) {
        super(message);
    }
}

/** The response when an action threw. Nothing was saved. */
export function actionFailed(error: unknown, datesTaken: string, fallback: string) {
    const refuse = (message: string, status: number) => NextResponse.json({ error: message }, { status });
    if (error instanceof ActionError) return refuse(error.message, error.status);
    if (error instanceof DatesTakenError) return refuse(datesTaken, 409);
    if (isWriteConflict(error)) return refuse('Another booking for this property was just updated. Refresh and try again.', 409);
    console.error(`${fallback}:`, error);
    return refuse(fallback, 500);
}

/**
 * Fetches the home's Airbnb bookings, so one made there since the last sync
 * stops this action. If that can't be done, a response asking the host to look.
 */
export async function airbnbUnchecked(listingId: string) {
    if ((await syncListingCalendars(listingId)) !== 'failed') return null;
    return NextResponse.json(
        { error: "We couldn't check the Airbnb calendar just now, so these dates may already be taken there.", code: 'calendar-unchecked' },
        { status: 503 }
    );
}

/** The host's optional message to the guest */
export const readMessage = (value: unknown) =>
    (typeof value === 'string' ? value.trim().slice(0, 2000) || null : null);

interface EmailedBooking {
    id: string;
    guestName: string;
    guestEmail: string;
    guestCount: number;
    startDate: Date;
    endDate: Date;
    nights: number;
    totalPrice: number;
    paymentReference: string | null;
    paymentDueAt: Date | null;
    listing: { title: string; imageSrc: string };
}

/** What every email about a booking shows */
export const emailDetails = (booking: EmailedBooking) => ({
    guestName: booking.guestName,
    listingTitle: booking.listing.title,
    imageSrc: booking.listing.imageSrc,
    checkInDate: formatUkDate(booking.startDate),
    checkOutDate: formatUkDate(booking.endDate),
    nights: booking.nights,
    guestCount: booking.guestCount,
    totalPrice: booking.totalPrice,
});

/** How the guest can pay: by bank transfer, and by card when that's switched on */
export const howToPay = (booking: EmailedBooking) => ({
    reference: booking.paymentReference ?? '',
    bank: getBankDetails(),
    payUrl: cardPaymentsOn() ? payUrl(booking.id) : null,
    dueBy: booking.paymentDueAt ? formatUkDate(booking.paymentDueAt) : null,
});

/** Emails the guest what the host did; replies go to the hosts. Returns false if it couldn't, as the change is saved either way. */
export async function emailGuest(booking: EmailedBooking, hostEmail: string | null | undefined, subject: string, html: string): Promise<boolean> {
    try {
        await sendEmail({
            to: [booking.guestEmail],
            replyTo: await getNotificationEmails(hostEmail),
            subject: `${subject} - ${booking.listing.title}`,
            html,
        });
        return true;
    } catch (error) {
        console.error(`Guest email failed (${subject}):`, error);
        return false;
    }
}
