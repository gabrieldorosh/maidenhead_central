import { NextResponse } from 'next/server';

import prisma from '@/app/libs/prismadb';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { PAYMENT_STATUS } from '@/app/libs/payments';
import { cancelScheduledCheckInEmail, sendCheckInEmailIfDue } from '@/app/libs/checkInEmail';
import { sendPaymentReceipt } from '@/app/libs/paymentReceipt';

/**
 * Host marks a bank transfer as received (or undoes it).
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

    const updated = await prisma.bookingRequest.update({
        where: { id: request.id },
        data: body.paid
            ? { paymentStatus: PAYMENT_STATUS.PAID, paidAt: request.paidAt ?? new Date() }
            : { paymentStatus: PAYMENT_STATUS.AWAITING, paidAt: null },
        select: { paymentStatus: true, paidAt: true },
    });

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
