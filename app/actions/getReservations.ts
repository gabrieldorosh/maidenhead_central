import { Prisma } from '@prisma/client';

import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';

interface IParams {
    // Stays booked by this user
    userId?: string;
    // Stays at this host's homes; at every home if they're an admin
    authorId?: string;
    isAdmin?: boolean;
    // Only stays with these check-out dates
    endDate?: { gte?: Date; lt?: Date };
}

export default async function getReservations({ userId, authorId, isAdmin, endDate }: IParams) {
    const where: Prisma.ReservationWhereInput = {
        ...(userId && { userId }),
        ...(authorId && { listing: manageableListingWhere({ id: authorId, isAdmin }) }),
        ...(endDate && { endDate }),
    };
    const reservations = await prisma.reservation.findMany({
        where,
        // Just what the pages show: whole homes, repeated for every
        // booking, made Bookings nearly 2 MB after two years
        include: { listing: { select: { id: true, title: true, slug: true, imageSrc: true } } },
        orderBy: { createdAt: 'desc' },
    });
    return reservations.map((reservation) => ({
        ...reservation,
        createdAt: reservation.createdAt.toISOString(),
        startDate: reservation.startDate.toISOString(),
        endDate: reservation.endDate.toISOString(),
    }));
}
