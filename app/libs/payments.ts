import { randomInt } from 'crypto';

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

// Short enough for UK bank reference fields (18 characters), e.g. "MC-7K3P9Q".
export function generatePaymentReference(): string {
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)];
    }
    return `MC-${code}`;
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

// Optional payment deadline. Off unless PAYMENT_DEADLINE_DAYS is set (1-30).
export function getPaymentDeadlineDays(env: Record<string, string | undefined> = process.env): number | null {
    const raw = env.PAYMENT_DEADLINE_DAYS?.trim();
    if (!raw || !/^\d+$/.test(raw)) return null;
    const days = Number(raw);
    return days >= 1 && days <= 30 ? days : null;
}

/**
 * When an accepted booking must be paid by: N days after accepting, but no
 * later than a day before check-in. Returns null (no auto-cancel) when the
 * deadline is off, or the stay is too soon to leave the guest at least a
 * day to pay; the host handles those by hand.
 */
export function computePaymentDueAt(acceptedAt: Date, startDate: Date, days: number | null): Date | null {
    if (!days) return null;
    const due = Math.min(acceptedAt.getTime() + days * DAY_MS, startDate.getTime() - DAY_MS);
    if (due < acceptedAt.getTime() + DAY_MS) return null;
    return new Date(due);
}

export function isPaymentOverdue(
    request: { status: string; paymentStatus?: string | null; paymentDueAt?: Date | null },
    now: Date
): boolean {
    return (
        request.status === 'ACCEPTED' &&
        request.paymentStatus === PAYMENT_STATUS.AWAITING &&
        !!request.paymentDueAt &&
        now > request.paymentDueAt
    );
}
