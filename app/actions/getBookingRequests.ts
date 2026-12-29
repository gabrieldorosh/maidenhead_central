import { Prisma } from '@prisma/client';

import prisma from '@/app/libs/prismadb';
import { checkInEmailBlocker } from '@/app/libs/checkIn';
import { manageableListingWhere } from '@/app/libs/admin';
import { isPractice } from '@/app/libs/replyTime';
import { getTeamEmails } from '@/app/libs/replyTime.server';
import { payUrl } from '@/app/libs/payLink';
import { textsOn, ukMobile } from '@/app/libs/smsWorks';
import { cardPaymentsOn } from '@/app/libs/sumup';
import { isPaymentOverdue, PAYMENT_STATUS } from '@/app/libs/payments';

type Manager = { id: string; isAdmin?: boolean };

// Accepted bookings, just enough to know which homes have a door code from an
// earlier stay: without a code of its own, a booking uses the last one before it
export type AcceptedStay = { listingId: string; startDate: Date; doorCodeEncrypted: string | null };

// Booking requests the user can manage (all of them for admins), newest first
export default async function getBookingRequests(manager: Manager, accepted: AcceptedStay[], where: Prisma.BookingRequestWhereInput) {
    const [requests, teamEmails] = await Promise.all([prisma.bookingRequest.findMany({
        where: { AND: [{ listing: manageableListingWhere(manager) }, where] },
        include: {
            listing: { select: { id: true, title: true, imageSrc: true, guestInfo: { select: { checkInTime: true } } } },
        },
        orderBy: { createdAt: 'desc' },
    }), getTeamEmails()]);

    const now = new Date();

    const firstCode = new Map<string, Date>();
    for (const { listingId, doorCodeEncrypted, startDate } of accepted) {
        const first = firstCode.get(listingId);
        if (doorCodeEncrypted && (!first || startDate < first)) firstCode.set(listingId, startDate);
    }
    const hasEarlierCode = ({ listingId, startDate }: { listingId: string; startDate: Date }) => {
        const first = firstCode.get(listingId);
        return !!first && first < startDate;
    };

    return requests.map(({ doorCodeEncrypted, checkInEmailScheduledId: _scheduledId, stayEmailScheduledFor: _stayEmailFor, stayEmailScheduledId: _stayEmailId, cardCheckouts: _checkouts, cardCheckoutLockedAt: _locked, checkInTextId: _textId, checkInTextAlertAt: _textAlert, cardPaidCheckoutId, answeredAt: _answered, ...stored }) => {
        // Queued with Resend and past its time: it has gone out
        const sentAt = stored.checkInEmailSentAt
            ?? (stored.checkInEmailScheduledFor && stored.checkInEmailScheduledFor <= now ? stored.checkInEmailScheduledFor : null);
        return { ...stored, paidByCard: !!cardPaidCheckoutId, refundInSumUp: !!cardPaidCheckoutId || !!stored.cardTransactionCode, checkInEmailSentAt: sentAt, doorCodeEncrypted };
    }).map(({ doorCodeEncrypted, ...request }) => ({
        ...request,
        practice: isPractice(request, teamEmails),
        usesLastDoorCode: !doorCodeEncrypted && hasEarlierCode(request),
        // For the host to send again if the guest can't find the email
        payLink: cardPaymentsOn() && request.status === 'ACCEPTED' && request.paymentStatus === PAYMENT_STATUS.AWAITING ? payUrl(request.id) : null,
        paymentOverdue: isPaymentOverdue(request, now),
        checkInTextSentAt: request.checkInTextSentAt?.toISOString() || null,
        // Not a UK mobile, so the code only goes by email
        emailOnly: textsOn() && !ukMobile(request.guestPhone),
        checkInEmailScheduledFor: request.checkInEmailScheduledFor?.toISOString() || null,
        paymentOverdueNoticeAt: request.paymentOverdueNoticeAt?.toISOString() || null,
        noDoorCodeAlertAt: null,
        // The code itself is only fetched on demand by the host
        hasDoorCode: !!doorCodeEncrypted || hasEarlierCode(request),
        checkInEmailBlocker: checkInEmailBlocker({ ...request, doorCodeEncrypted: doorCodeEncrypted ?? (hasEarlierCode(request) ? 'last' : null) }, now, { checkInTime: request.listing.guestInfo?.checkInTime }),
        paidAt: request.paidAt?.toISOString() || null,
        paymentDueAt: request.paymentDueAt?.toISOString() || null,
        doorCodeSetAt: request.doorCodeSetAt?.toISOString() || null,
        hostReminderSentAt: request.hostReminderSentAt?.toISOString() || null,
        checkInEmailSentAt: request.checkInEmailSentAt?.toISOString() || null,
        receiptSentAt: request.receiptSentAt?.toISOString() || null,
        dateChanges: request.dateChanges.map((move) => ({
            ...move, changedAt: move.changedAt.toISOString(), startDate: move.startDate.toISOString(), endDate: move.endDate.toISOString(), paidAt: move.paidAt?.toISOString() || null,
        })),
        startDate: request.startDate.toISOString(),
        endDate: request.endDate.toISOString(),
        createdAt: request.createdAt.toISOString(),
        updatedAt: request.updatedAt.toISOString(),
        decidedAt: request.decidedAt?.toISOString() || null,
    }));
}

export type SafeBookingRequest = Awaited<ReturnType<typeof getBookingRequests>>[number];
