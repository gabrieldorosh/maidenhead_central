import prisma from '@/app/libs/prismadb';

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

    return requests.map((request) => ({
        ...request,
        startDate: request.startDate.toISOString(),
        endDate: request.endDate.toISOString(),
        createdAt: request.createdAt.toISOString(),
        updatedAt: request.updatedAt.toISOString(),
        decidedAt: request.decidedAt?.toISOString() || null,
    }));
}

export type SafeBookingRequest = Awaited<ReturnType<typeof getBookingRequests>>[number];
