import { subDays } from 'date-fns';
import { Prisma } from '@prisma/client';
import { nightlyPriceFor, quoteStay } from './pricing';
import { ListingDiscount } from './discounts';
import { ChosenExtra, ListingExtra, chooseExtras } from './extras';

export const DEFAULT_MIN_STAY = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

// The server runs in UTC, but dates are UK local midnights. Format them in UK time
// so a check-in during British Summer Time doesn't show as the day before.
export function formatUkDate(date: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/London',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(date);
}

// Dates arrive as ISO strings created in the guest's browser (local midnight),
// while imported calendar reservations are stored at UTC midnight. Allow up to
// 12 hours of slack so a check-out day can still be another booking's check-in day.
const TIMEZONE_SLACK_MS = 12 * 60 * 60 * 1000;

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[\+]?[0-9][\d\s\-\(\)]{6,20}$/;

interface ListingRules {
    price: number;
    guestCount: number;
    minStay: number | null;
    includedGuests?: number | null;
    extraGuestFee?: number | null;
    discounts?: ListingDiscount[] | null;
    cleaningFee?: number | null;
    extras?: ListingExtra[] | null;
}

export interface BookingInput {
    startDate: unknown;
    endDate: unknown;
    guestCount: unknown;
    guestName: unknown;
    guestEmail: unknown;
    guestPhone: unknown;
    message?: unknown;
    extraIds?: unknown; // ids of the listing's extras the guest ticked
}

export interface ValidBooking {
    startDate: Date;
    endDate: Date;
    nights: number;
    guestCount: number;
    totalPrice: number; // after the direct booking discount
    discountAmount: number;
    offersAmount: number; // host discounts, before the direct discount
    offerSummary: string | null;
    cleaningFee: number;
    extras: ChosenExtra[];
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    message: string | null;
}

type Result = { ok: true; booking: ValidBooking } | { ok: false; error: string };

const asTrimmedString = (value: unknown, maxLength: number) =>
    typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

/**
 * Stay dates are calendar days, stored as UTC midnight (as imported reservations are),
 * so they read as the same day in UK time whatever the guest's browser time zone.
 * Accepts "YYYY-MM-DD", or a full timestamp of the guest's local midnight, which is
 * rounded to the nearest UTC midnight (correct for any offset within ±12 hours).
 */
export function toStayDate(value: string): Date | null {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
        const date = new Date(Date.UTC(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]));
        // Reject dates that roll over, e.g. 2027-02-30
        return date.toISOString().slice(0, 10) === value ? date : null;
    }
    const parsed = new Date(value);
    if (isNaN(parsed.getTime())) {
        return null;
    }
    return new Date(Math.round(parsed.getTime() / DAY_MS) * DAY_MS);
}

/**
 * Validates a booking request against the listing and recalculates the price.
 * The client's price is never trusted.
 */
export function validateBooking(input: BookingInput, listing: ListingRules): Result {
    const guestName = asTrimmedString(input.guestName, 100);
    const guestEmail = asTrimmedString(input.guestEmail, 200).toLowerCase();
    const guestPhone = asTrimmedString(input.guestPhone, 30);
    const message = asTrimmedString(input.message, 2000) || null;
    const guestCount = Number(input.guestCount);

    if (!guestName || !guestEmail || !guestPhone) {
        return { ok: false, error: 'Please fill in your name, email and phone number' };
    }
    if (!emailRegex.test(guestEmail)) {
        return { ok: false, error: 'Invalid email format' };
    }
    if (!phoneRegex.test(guestPhone)) {
        return { ok: false, error: 'Invalid phone number format' };
    }

    if (!Number.isInteger(guestCount) || guestCount < 1) {
        return { ok: false, error: 'Please choose the number of guests' };
    }
    if (guestCount > listing.guestCount) {
        return { ok: false, error: `This property sleeps up to ${listing.guestCount} guests` };
    }

    if (typeof input.startDate !== 'string' || typeof input.endDate !== 'string') {
        return { ok: false, error: 'Please select check-in and check-out dates' };
    }
    const startDate = toStayDate(input.startDate);
    const endDate = toStayDate(input.endDate);
    if (!startDate || !endDate) {
        return { ok: false, error: 'Invalid dates' };
    }
    // One day of tolerance for time zones
    if (startDate < subDays(new Date(), 1)) {
        return { ok: false, error: 'Check-in date is in the past' };
    }

    // Round rather than count UTC calendar days, so stays across a clock change still count correctly
    const nights = Math.round((endDate.getTime() - startDate.getTime()) / DAY_MS);
    if (nights < 1) {
        return { ok: false, error: 'Check-out must be after check-in' };
    }
    const minStay = listing.minStay || DEFAULT_MIN_STAY;
    if (nights < minStay) {
        return { ok: false, error: `Minimum stay is ${minStay} nights` };
    }
    if (nights > 365) {
        return { ok: false, error: 'Stays longer than a year must be arranged with the host' };
    }

    const quote = quoteStay(nights, nightlyPriceFor(listing, guestCount).nightlyPrice, {
        discounts: listing.discounts,
        checkIn: startDate.toISOString().slice(0, 10), // stay dates are UTC midnights
        cleaningFee: listing.cleaningFee,
        extras: chooseExtras(listing.extras, input.extraIds, nights),
    });

    return {
        ok: true,
        booking: {
            startDate,
            endDate,
            nights,
            guestCount,
            totalPrice: quote.total,
            discountAmount: quote.discount,
            offersAmount: quote.offersTotal,
            offerSummary: quote.offers.map((offer) => offer.label).join(', ') || null,
            cleaningFee: quote.cleaningFee,
            extras: quote.extras,
            guestName,
            guestEmail,
            guestPhone,
            message,
        },
    };
}

/**
 * Prisma filter for reservations on a listing that overlap the given stay.
 * Covers website, imported and manual reservations alike.
 */
export function overlappingReservations(
    listingId: string,
    startDate: Date,
    endDate: Date
): Prisma.ReservationWhereInput {
    return {
        listingId,
        startDate: { lt: new Date(endDate.getTime() - TIMEZONE_SLACK_MS) },
        endDate: { gt: new Date(startDate.getTime() + TIMEZONE_SLACK_MS) },
    };
}

export function escapeHtml(value: string | number | null | undefined): string {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
