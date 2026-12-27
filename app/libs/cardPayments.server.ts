import { Prisma, type BookingRequest, type CardCheckout } from '@prisma/client';

import { escapeHtml, formatUkDate } from './bookingRules';
import { sendCheckInEmailIfDue } from './checkInEmail';
import { formatPounds, roundMoney } from './money';
import { notifyHosts } from './notifyHosts';
import { payToken, payUrl } from './payLink';
import { sendPaymentReceipt } from './paymentReceipt';
import { isPaid, PAYMENT_STATUS } from './payments';
import prisma from './prismadb';
import { siteUrl } from './siteUrl';
import { cardPaymentsOn, createCheckout, deactivateCheckout, getCheckout, getSumUpConfig, type SumUpCheckout } from './sumup';

// Card payments for accepted bookings. The guest's payment link opens a page
// on our site, and "Pay by card" there opens a SumUp payment page (a
// "checkout"). A booking only becomes paid after asking SumUp's API: the
// guest coming back, or a message claiming to be from SumUp, is just a prompt
// to ask.

const MINUTE = 60 * 1000;
const CHECKOUT_LASTS = 30 * MINUTE; // as long as SumUp keeps its page open
const REUSE_IF_LEFT = 10 * MINUTE;
const LOCK_LASTS = 45 * 1000;
const KEEP_CHECKING = 24 * 60 * MINUTE; // after a checkout runs out, in case SumUp was slow to finish
const MAX_CHECKOUTS = 20;

type Defer = (work: () => Promise<void>) => void;

// Reads then writes in one transaction. Two at once conflict, and the second tries again.
async function changeBooking<T>(
    requestId: string,
    change: (booking: BookingRequest) => { data?: Prisma.BookingRequestUpdateInput; result: T }
): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await prisma.$transaction(async (tx) => {
                const booking = await tx.bookingRequest.findUniqueOrThrow({ where: { id: requestId } });
                const { data, result } = change(booking);
                if (data) await tx.bookingRequest.update({ where: { id: requestId }, data });
                return result;
            });
        } catch (error) {
            const conflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
            if (!conflict || attempt >= 5) throw error;
        }
    }
}

const withSettled = (checkouts: CardCheckout[], checkoutId: string): CardCheckout[] =>
    checkouts.map((checkout) => (checkout.checkoutId === checkoutId ? { ...checkout, settled: true } : checkout));

const markSettled = (requestId: string, checkoutId: string) =>
    changeBooking(requestId, (booking) => ({ data: { cardCheckouts: withSettled(booking.cardCheckouts, checkoutId) }, result: undefined }));

// What SumUp says was paid has to be what we asked for
const isExpectedPayment = (checkout: SumUpCheckout, ours: CardCheckout): boolean =>
    checkout.id === ours.checkoutId &&
    checkout.checkout_reference === ours.reference &&
    checkout.currency === 'GBP' &&
    checkout.merchant_code === getSumUpConfig()?.merchantCode &&
    Math.round(checkout.amount * 100) === Math.round(ours.amount * 100);

const transactionCode = (checkout: SumUpCheckout): string | null =>
    checkout.transaction_code ?? checkout.transactions?.find((t) => t.status === 'SUCCESSFUL')?.transaction_code ?? null;

const stayLine = (booking: BookingRequest) =>
    `Stay: ${escapeHtml(formatUkDate(booking.startDate))} to ${escapeHtml(formatUkDate(booking.endDate))}`;

async function afterPaid(requestId: string): Promise<void> {
    await sendPaymentReceipt(requestId);
    await sendCheckInEmailIfDue(requestId);
    const booking = await prisma.bookingRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: { listing: { select: { title: true, user: { select: { email: true } } } } },
    });
    await notifyHosts(
        `Paid by card: ${booking.guestName}, ${formatUkDate(booking.startDate)}`,
        `<p>${escapeHtml(booking.guestName)} has paid <strong>${formatPounds(booking.totalPrice)}</strong> by card for ${escapeHtml(booking.listing.title)}. The booking is marked as paid.</p>
        <p>${stayLine(booking)}<br>Reference: ${escapeHtml(booking.paymentReference)}</p>
        <p><a href="${siteUrl()}/bookings">Open bookings</a></p>`,
        booking.listing.user.email
    );
}

// Money we shouldn't keep: paid twice, or after the booking was cancelled
async function reportUnneededPayment(requestId: string, checkout: SumUpCheckout): Promise<void> {
    const booking = await prisma.bookingRequest.findUniqueOrThrow({
        where: { id: requestId },
        include: { listing: { select: { title: true, user: { select: { email: true } } } } },
    });
    const why = booking.status !== 'ACCEPTED'
        ? 'but the booking is no longer active'
        : isPaid(booking) ? 'but the booking was already paid' : "but it doesn't match what we asked for";
    const code = transactionCode(checkout);
    const sent = await notifyHosts(
        `Check a card payment: ${booking.guestName}, ${formatUkDate(booking.startDate)}`,
        `<p>${escapeHtml(booking.guestName)} paid <strong>${formatPounds(checkout.amount)}</strong> by card for ${escapeHtml(booking.listing.title)}, ${why}.</p>
        <p>${stayLine(booking)}<br>Reference: ${escapeHtml(booking.paymentReference)}${code ? `<br>SumUp transaction: ${escapeHtml(code)}` : ''}</p>
        <p>Look at it in SumUp and refund it if it isn't owed.</p>`,
        booking.listing.user.email
    );
    // Left open if the email failed, so the next check tries again
    if (sent) await markSettled(requestId, checkout.id);
}

/**
 * Asks SumUp about the booking's open checkouts and marks the booking paid if
 * one has been. Safe to call at any time and more than once. Throws if SumUp
 * can't be reached. Emails go through defer when given, else before returning.
 */
export async function settleCardPayments(requestId: string, { now = new Date(), defer }: { now?: Date; defer?: Defer } = {}): Promise<void> {
    if (!cardPaymentsOn()) return;
    const booking = await prisma.bookingRequest.findUnique({ where: { id: requestId }, select: { cardCheckouts: true } });
    const run = async (work: () => Promise<void>) => (defer ? defer(work) : work());

    for (const ours of booking?.cardCheckouts.filter((c) => !c.settled) ?? []) {
        const checkout = await getCheckout(ours.checkoutId);
        if (checkout?.status !== 'PAID') {
            if (!checkout || now.getTime() > ours.validUntil.getTime() + KEEP_CHECKING) await markSettled(requestId, ours.checkoutId);
            continue;
        }
        const outcome = await changeBooking<'paid' | 'unneeded' | 'done'>(requestId, (current) => {
            const stored = current.cardCheckouts.find((c) => c.checkoutId === ours.checkoutId);
            if (!stored || stored.settled) return { result: 'done' };
            if (current.status !== 'ACCEPTED' || current.paymentStatus !== PAYMENT_STATUS.AWAITING || !isExpectedPayment(checkout, stored)) {
                return { result: 'unneeded' };
            }
            return {
                data: {
                    paymentStatus: PAYMENT_STATUS.PAID,
                    paidAt: now,
                    cardPaidCheckoutId: ours.checkoutId,
                    cardTransactionCode: transactionCode(checkout),
                    cardCheckouts: withSettled(current.cardCheckouts, ours.checkoutId),
                },
                result: 'paid',
            };
        });
        if (outcome === 'paid') await run(() => afterPaid(requestId));
        if (outcome === 'unneeded') await run(() => reportUnneededPayment(requestId, checkout));
    }
}

export type StartResult = { url: string } | { error: string; status: number };

const TRY_AGAIN = "We couldn't open the card payment page. Please try again in a minute, or pay by bank transfer.";

/** Opens a SumUp payment page for the booking, or returns the one already open. */
export async function startCardPayment(requestId: string, now = new Date()): Promise<StartResult> {
    if (!cardPaymentsOn()) return { error: 'Card payments are not available. Please pay by bank transfer.', status: 404 };

    // One at a time, so two tabs can't open two pages that both take the money
    const locked = await changeBooking(requestId, (booking) =>
        booking.cardCheckoutLockedAt && now.getTime() - booking.cardCheckoutLockedAt.getTime() < LOCK_LASTS
            ? { result: false }
            : { data: { cardCheckoutLockedAt: now }, result: true }
    );
    if (!locked) return { error: 'The payment page is already opening. Please try again in a moment.', status: 409 };

    try {
        await settleCardPayments(requestId, { now });
        const booking = await prisma.bookingRequest.findUniqueOrThrow({
            where: { id: requestId },
            include: { listing: { select: { title: true } } },
        });
        if (isPaid(booking) && booking.status === 'ACCEPTED') return { error: 'This booking is already paid.', status: 409 };
        if (booking.status !== 'ACCEPTED' || booking.endDate <= now) return { error: 'This booking can no longer be paid for.', status: 409 };
        if (booking.cardCheckouts.length >= MAX_CHECKOUTS) return { error: 'Too many card attempts. Please pay by bank transfer or contact us.', status: 429 };

        const amount = roundMoney(booking.totalPrice);
        for (const open of booking.cardCheckouts.filter((c) => !c.settled && c.validUntil > now)) {
            const reusable = open.amount === amount && open.validUntil.getTime() - now.getTime() >= REUSE_IF_LEFT;
            if (reusable && (await getCheckout(open.checkoutId))?.status === 'PENDING') return { url: open.url };
            // Close it before opening another. If SumUp won't close a page that
            // can still be paid, stop rather than risk taking the money twice.
            try {
                await deactivateCheckout(open.checkoutId);
            } catch (error) {
                const status = (await getCheckout(open.checkoutId))?.status;
                if (status === 'PENDING' || status === 'PAID') throw error;
            }
        }

        const reference = `${booking.paymentReference ?? 'MC'}-${booking.id.slice(-4)}-${booking.cardCheckouts.length + 1}`;
        const validUntil = new Date(now.getTime() + CHECKOUT_LASTS);
        const checkout = await createCheckout({
            reference,
            amount,
            description: `${booking.listing.title}, ${formatUkDate(booking.startDate)}, ${booking.paymentReference}`,
            validUntil,
            redirectUrl: `${payUrl(booking.id)}?returned=1`,
            returnUrl: `${siteUrl()}/api/pay/${payToken(booking.id)}/sumup`,
        });
        if (!checkout.hosted_checkout_url) throw new Error('SumUp gave no payment page');
        const entry: CardCheckout = { checkoutId: checkout.id, reference, amount, url: checkout.hosted_checkout_url, validUntil, settled: false };
        // The booking may have been cancelled or marked paid while SumUp was answering
        const stillOwed = await changeBooking(requestId, (current) => ({
            data: { cardCheckouts: [...current.cardCheckouts, entry] },
            result: current.status === 'ACCEPTED' && current.paymentStatus === PAYMENT_STATUS.AWAITING,
        }));
        if (!stillOwed) {
            await closeCardCheckouts(requestId);
            return { error: 'This booking no longer needs paying for.', status: 409 };
        }
        return { url: entry.url };
    } catch (error) {
        console.error('Card payment page error:', error);
        return { error: TRY_AGAIN, status: 502 };
    } finally {
        await prisma.bookingRequest.updateMany({ where: { id: requestId, cardCheckoutLockedAt: now }, data: { cardCheckoutLockedAt: null } });
    }
}

/**
 * Stops the booking's open payment pages from taking money, after it's
 * cancelled or paid another way. Best effort: a payment that slips through is
 * reported to the hosts by settleCardPayments.
 */
export async function closeCardCheckouts(requestId: string): Promise<void> {
    if (!cardPaymentsOn()) return;
    const booking = await prisma.bookingRequest.findUnique({ where: { id: requestId }, select: { cardCheckouts: true } });
    for (const { checkoutId } of booking?.cardCheckouts.filter((c) => !c.settled) ?? []) {
        await deactivateCheckout(checkoutId).catch((error) => console.error('Could not close a card payment page:', error));
    }
}

/** Morning check of payments SumUp couldn't tell us about, and receipts that failed. Returns how many bookings became paid. */
export async function settleOpenCardPayments(now = new Date()): Promise<number> {
    if (!cardPaymentsOn()) return 0;
    const open = await prisma.bookingRequest.findMany({
        where: { cardCheckouts: { some: { settled: false } } },
        select: { id: true, paymentStatus: true },
    });
    let paid = 0;
    for (const { id, paymentStatus } of open) {
        try {
            await settleCardPayments(id, { now });
            const after = await prisma.bookingRequest.findUnique({ where: { id }, select: { paymentStatus: true } });
            if (after?.paymentStatus === PAYMENT_STATUS.PAID && paymentStatus !== PAYMENT_STATUS.PAID) paid++;
        } catch (error) {
            console.error('Card payment check error:', error);
        }
    }
    const noReceipt = await prisma.bookingRequest.findMany({
        where: {
            status: 'ACCEPTED',
            paymentStatus: PAYMENT_STATUS.PAID,
            cardPaidCheckoutId: { isSet: true, not: null },
            OR: [{ receiptSentAt: null }, { receiptSentAt: { isSet: false } }],
        },
        select: { id: true },
    });
    for (const { id } of noReceipt) await sendPaymentReceipt(id, now);
    return paid;
}
