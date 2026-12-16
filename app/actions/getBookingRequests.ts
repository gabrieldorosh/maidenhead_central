import prisma from '@/app/libs/prismadb';
import { checkInEmailBlocker } from '@/app/libs/checkIn';

interface IParams {
    hostId: string;
}

// All booking requests for listings owned by this host, newest first
export default async function getBookingRequests({ hostId }: IParams) {
    const requests = await prisma.bookingRequest.findMany({
        where: { listing: { userId: hostId } },
        include: {
            listing: { select: { id: true, title: true, imageSrc: true } },
        },
        orderBy: { createdAt: 'desc' },
    });

    const now = new Date();

    return requests.map(({ doorCodeEncrypted, ...request }) => ({
        ...request,
        // The code itself is only fetched on demand by the host
        hasDoorCode: !!doorCodeEncrypted,
        checkInEmailBlocker: checkInEmailBlocker({ ...request, doorCodeEncrypted }, now),
        paidAt: request.paidAt?.toISOString() || null,
        paymentDueAt: request.paymentDueAt?.toISOString() || null,
        doorCodeSetAt: request.doorCodeSetAt?.toISOString() || null,
        hostReminderSentAt: request.hostReminderSentAt?.toISOString() || null,
        checkInEmailSentAt: request.checkInEmailSentAt?.toISOString() || null,
        startDate: request.startDate.toISOString(),
        endDate: request.endDate.toISOString(),
        createdAt: request.createdAt.toISOString(),
        updatedAt: request.updatedAt.toISOString(),
        decidedAt: request.decidedAt?.toISOString() || null,
    }));
}

export type SafeBookingRequest = Awaited<ReturnType<typeof getBookingRequests>>[number];
