import { randomInt } from 'crypto';

export { amountDue, amountPaid } from './amountPaid';

// Bank transfer payments (#53). The host accepts a request, the guest gets
// bank details and a reference by email, and the host marks it paid once the
// money arrives.

export const PAYMENT_STATUS = {
    AWAITING: 'AWAITING',
    PAID: 'PAID',
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

// No 0/O or 1/I/L, so the reference is easy to read out and type into a banking app.
const REFERENCE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const randomCode = (length: number) =>
    Array.from({ length }, () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)]).join('');

// The inward part of the property's postcode ("SL6 5DY" gives "5DY"), or the
// first letters of its name when no postcode is saved
export function referencePropertyCode(address: string | null | undefined, title: string): string {
    const match = address?.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*(\d[A-Z]{2})\b/i);
    if (match) return match[1].toUpperCase();
    const letters = title.toUpperCase().replace(/[^A-Z]/g, '');
    return (letters.slice(0, 3) || 'MCX').padEnd(3, 'X');
}

// Booking reference agreed with the client: MC, the property's postcode end,
// the check-in date (MMDD) and a short code, e.g. "MC5DY0315K7". Letters and
// digits only, no dashes, as some banking apps reject or strip punctuation in
// the reference field; at most 11 characters, well under the 18 UK banks allow.
// Older references with dashes ("MC-5DY-0315-K7") stay as they were, since
// guests have already been sent them. checkIn is a stay date (UTC midnight).
export function generatePaymentReference(propertyCode: string, checkIn: Date): string {
    const mm = String(checkIn.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(checkIn.getUTCDate()).padStart(2, '0');
    return `MC${propertyCode}${mm}${dd}${randomCode(2)}`;
}

export interface BankDetails {
    accountName: string;
    sortCode: string;
    accountNumber: string;
}

// Bank details come from env vars so they never land in the public repo.
// Returns null until all three are set; emails then ask the guest to wait
// for the host to send details.
export function getBankDetails(env: Record<string, string | undefined> = process.env): BankDetails | null {
    const accountName = env.BANK_ACCOUNT_NAME?.trim();
    const sortCode = env.BANK_SORT_CODE?.trim();
    const accountNumber = env.BANK_ACCOUNT_NUMBER?.trim();

    if (!accountName || !sortCode || !accountNumber) return null;

    return { accountName, sortCode, accountNumber };
}

export function isPaid(request: { paymentStatus?: string | null }): boolean {
    return request.paymentStatus === PAYMENT_STATUS.PAID;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_PAYMENT_DEADLINE_DAYS = 3; // as in the booking terms

// Days a guest has to pay after we accept. PAYMENT_DEADLINE_DAYS changes it
// (1-30), and 0 turns it off.
export function getPaymentDeadlineDays(env: Record<string, string | undefined> = process.env): number | null {
    const raw = env.PAYMENT_DEADLINE_DAYS?.trim();
    if (!raw) return DEFAULT_PAYMENT_DEADLINE_DAYS;
    if (!/^\d+$/.test(raw)) return null;
    const days = Number(raw);
    return days >= 1 && days <= 30 ? days : null;
}

/**
 * When an accepted booking must be paid by: N days after accepting, but no
 * later than a day before check-in. Returns null (no due date) when the
 * deadline is off, or the stay is too soon to leave the guest at least a
 * day to pay; the host handles those by hand.
 */
export function computePaymentDueAt(acceptedAt: Date, startDate: Date, days: number | null): Date | null {
    if (!days) return null;
    const due = Math.min(acceptedAt.getTime() + days * DAY_MS, startDate.getTime() - DAY_MS);
    if (due < acceptedAt.getTime() + DAY_MS) return null;
    return new Date(due);
}

const ukDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });

// Guests are told a day ("pay by Friday"), so it's only late once that UK day is over
export function isPaymentOverdue(
    request: { status: string; paymentStatus?: string | null; paymentDueAt?: Date | null },
    now: Date
): boolean {
    return (
        request.status === 'ACCEPTED' &&
        request.paymentStatus === PAYMENT_STATUS.AWAITING &&
        !!request.paymentDueAt &&
        ukDay.format(now) > ukDay.format(request.paymentDueAt)
    );
}
