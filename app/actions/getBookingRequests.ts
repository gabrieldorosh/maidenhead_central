import prisma from '@/app/libs/prismadb';
import { checkInEmailBlocker } from '@/app/libs/checkIn';
import { manageableListingWhere } from '@/app/libs/admin';

interface IParams {
    hostId: string;
    isAdmin?: boolean;
}

// Booking requests the user can manage (all of them for admins), newest first
export default async function getBookingRequests({ hostId, isAdmin }: IParams) {
    const requests = await prisma.bookingRequest.findMany({
        where: { listing: manageableListingWhere({ id: hostId, isAdmin }) },
        include: {
            listing: { select: { id: true, title: true, imageSrc: true, guestInfo: { select: { checkInTime: true } } } },
        },
        orderBy: { createdAt: 'desc' },
    });

    const now = new Date();

    return requests.map(({ doorCodeEncrypted, ...request }) => ({
        ...request,
        // The code itself is only fetched on demand by the host
        hasDoorCode: !!doorCodeEncrypted,
        checkInEmailBlocker: checkInEmailBlocker({ ...request, doorCodeEncrypted }, now, { checkInTime: request.listing.guestInfo?.checkInTime }),
        paidAt: request.paidAt?.toISOString() || null,
        paymentDueAt: request.paymentDueAt?.toISOString() || null,
        doorCodeSetAt: request.doorCodeSetAt?.toISOString() || null,
        hostReminderSentAt: request.hostReminderSentAt?.toISOString() || null,
        checkInEmailSentAt: request.checkInEmailSentAt?.toISOString() || null,
        receiptSentAt: request.receiptSentAt?.toISOString() || null,
        startDate: request.startDate.toISOString(),
        endDate: request.endDate.toISOString(),
        createdAt: request.createdAt.toISOString(),
        updatedAt: request.updatedAt.toISOString(),
        decidedAt: request.decidedAt?.toISOString() || null,
    }));
}

export type SafeBookingRequest = Awaited<ReturnType<typeof getBookingRequests>>[number];
