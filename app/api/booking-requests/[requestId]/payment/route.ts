import { after, NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import { cancelScheduledCheckInEmail, sendCheckInEmailIfDue } from '@/app/libs/checkInEmail';
import { closeCardCheckouts, settleCardPayments } from '@/app/libs/cardPayments.server';
import { sendPaymentReceipt } from '@/app/libs/paymentReceipt';
import { isEmpty } from '@/app/libs/sendOnce';

/**
 * Host marks a bank transfer as received (or undoes it). Card payments mark
 * themselves, and can't be undone here.
 * Body: { paid: boolean }
 * Marking it paid emails the guest a receipt (once per booking, #60), and if
 * it's already check-in day, the guest's check-in email goes out now.
 */
export async function PATCH(
    httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    const body = await httpRequest.json().catch(() => ({}));
    if (typeof body?.paid !== 'boolean') {
        return NextResponse.json({ error: 'paid must be true or false' }, { status: 400 });
    }
    if (request.status !== 'ACCEPTED') {
        return NextResponse.json({ error: 'Only accepted bookings can be marked as paid' }, { status: 409 });
    }

    // The guest may have paid by card since the page was opened
    await settleCardPayments(request.id, { defer: after }).catch((error) => console.error('Card payment check error:', error));
    const current = await prisma.bookingRequest.findUniqueOrThrow({
        where: { id: request.id },
        select: { paidAt: true, cardPaidCheckoutId: true },
    });
    if (current.cardPaidCheckoutId) {
        return NextResponse.json({ error: 'The guest paid this by card. To give the money back, cancel the booking and refund it in SumUp.' }, { status: 409 });
    }

    const updated = body.paid
        ? { paymentStatus: PAYMENT_STATUS.PAID, paidAt: current.paidAt ?? new Date() }
        : { paymentStatus: PAYMENT_STATUS.AWAITING, paidAt: null };
    // Only while it's still accepted and not paid by card: someone may have
    // cancelled it, or the guest paid, since it was looked up
    const { count } = await prisma.bookingRequest.updateMany({
        where: { id: request.id, status: 'ACCEPTED', ...isEmpty('cardPaidCheckoutId') },
        data: updated,
    });
    if (count !== 1) {
        return NextResponse.json({ error: 'This booking was just updated. Refresh and try again.' }, { status: 409 });
    }

    // Already paid by bank transfer: don't let a card pay again
    if (body.paid) after(() => closeCardCheckouts(request.id));

    // Not paid after all: stop a door code already queued for today
    const codeStopped = body.paid || (await cancelScheduledCheckInEmail(request));

    const receipt = body.paid ? await sendPaymentReceipt(request.id) : null;
    const checkIn = body.paid ? await sendCheckInEmailIfDue(request.id) : null;

    return NextResponse.json({
        ...updated,
        receiptSent: receipt?.sent ?? false,
        receiptFailed: receipt?.sent === false && receipt.reason === 'email-failed',
        checkInEmailSent: checkIn?.sent ?? false,
        doorCodeMayStillSend: !codeStopped,
    });
}
