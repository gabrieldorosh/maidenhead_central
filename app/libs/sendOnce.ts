import type { Prisma } from '@prisma/client';

import prisma from './prismadb';

// When each one-off email or text about a booking went out
type SentField =
    | 'receiptSentAt' | 'checkInEmailSentAt' | 'hostReminderSentAt' | 'noDoorCodeAlertAt' | 'paymentOverdueNoticeAt'
    | 'checkInTextSentAt' | 'checkInTextAlertAt'
    | 'preArrivalSentAt' | 'checkoutReminderSentAt' | 'thankYouSentAt';

/**
 * Matches bookings where a field is empty. Older bookings don't have the newer
 * fields at all, and on MongoDB a null filter doesn't match a missing field.
 */
export const isEmpty = (field: string): { OR: Prisma.BookingRequestWhereInput[] } => ({
    OR: [{ [field]: null }, { [field]: { isSet: false } }],
});

/**
 * Sends an email that must only go once per booking. The booking is marked as
 * sent first, so two runs at the same moment can't both send it, and unmarked
 * if `send` fails (throws or returns false), so the next run tries again.
 */
export async function sendOnce(
    requestId: string,
    field: SentField,
    now: Date,
    send: () => Promise<unknown>,
    onlyIf: Prisma.BookingRequestWhereInput = {}
): Promise<'sent' | 'already-sent' | 'email-failed'> {
    const { count } = await prisma.bookingRequest.updateMany({
        where: { id: requestId, ...onlyIf, ...isEmpty(field) },
        data: { [field]: now },
    });
    if (count !== 1) return 'already-sent';

    let failure: unknown = null;
    try {
        if ((await send()) !== false) return 'sent';
    } catch (error) {
        failure = error;
    }
    console.error(`Not sent (${field}, booking ${requestId}):`, failure ?? 'see the error above');
    await prisma.bookingRequest.updateMany({ where: { id: requestId, [field]: now }, data: { [field]: null } });
    return 'email-failed';
}
