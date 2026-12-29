import { Prisma } from '@prisma/client';

import { ActionError } from '@/app/libs/bookingActions.server';
import { planCancellation } from '@/app/libs/cancellation';
import { holdDates } from '@/app/libs/holdDates';
import { computePaymentDueAt, generatePaymentReference, getPaymentDeadlineDays, PAYMENT_STATUS, referencePropertyCode } from '@/app/libs/payments';
import { RESERVATION_SOURCE } from '@/app/libs/reservationSource';

type Tx = Prisma.TransactionClient;
type Changes = Prisma.BookingRequestUncheckedUpdateManyInput;

export const findBooking = (tx: Tx, id: string) => tx.bookingRequest.findUniqueOrThrow({
    where: { id },
    include: { listing: { include: { guestInfo: { select: { address: true } } } } },
});
type Booking = Prisma.PromiseReturnType<typeof findBooking>;

// What each decision does to the calendar, and what changes on the booking

/** Blocks the dates and asks for payment */
export async function accept(tx: Tx, booking: Booking) {
    const { listing, listingId, startDate, endDate, totalPrice } = booking;
    await holdDates(tx, listingId, { startDate, endDate });
    // Guests have no account, so the stay is held under the host's, as Airbnb stays are
    const reservation = await tx.reservation.create({
        data: { userId: listing.userId, listingId, startDate, endDate, totalPrice, source: RESERVATION_SOURCE.WEBSITE },
    });
    return {
        status: 'ACCEPTED',
        answeredAt: new Date(), // for the reply time guests see
        reservationId: reservation.id,
        paymentReference: booking.paymentReference
            || generatePaymentReference(referencePropertyCode(listing.guestInfo?.address, listing.title), startDate),
        paymentStatus: PAYMENT_STATUS.AWAITING,
        paymentDueAt: computePaymentDueAt(new Date(), startDate, getPaymentDeadlineDays()),
    } satisfies Changes;
}

export const decline = async () => ({ status: 'DECLINED', answeredAt: new Date() }) satisfies Changes;

/** Frees the dates and works out the refund */
export async function cancel(tx: Tx, booking: Booking, body: { cancelledBy?: unknown; requestedOn?: unknown }) {
    const result = planCancellation(booking, body);
    if (!result.ok) throw new ActionError(result.error, 400);
    if (booking.reservationId) await tx.reservation.deleteMany({ where: { id: booking.reservationId } });
    return { status: 'CANCELLED', reservationId: null, ...result.cancellation } satisfies Changes;
}
