import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';
import { ReservationQuery } from '../types';

interface IParams {
    userId?: string;
    authorId?: string;
    // With authorId: admins see reservations for every listing, not just their own
    isAdmin?: boolean;
    // Only stays with these check-out dates
    endDate?: { gte?: Date; lt?: Date };
}

export default async function getReservations(
    params: IParams
) {
    try {
        const { userId, authorId, isAdmin, endDate } = params;

        const query: ReservationQuery = {};

        // Find all reservations for this user
        if (userId) {
            query.userId = userId;
        }

        // Find all reservations for listings for this host
        if (authorId) {
            query.listing = manageableListingWhere({ id: authorId, isAdmin });
        }

        if (endDate) query.endDate = endDate;

        const reservations = await prisma.reservation.findMany({
            where: query,
            // Just what the pages show: whole homes, repeated for every
            // booking, made Bookings nearly 2 MB after two years
            include: {
                listing: { select: { id: true, title: true, slug: true, imageSrc: true } },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });

        const SafeReservations = reservations.map(
            (reservation) => ({
                ...reservation,
                createdAt: reservation.createdAt.toISOString(),
                startDate: reservation.startDate.toISOString(),
                endDate: reservation.endDate.toISOString(),
            })
        );

        return SafeReservations;
    } catch (error: unknown) {
        // Safely narrow down the error type
        if (error instanceof Error) {
            throw new Error(error.message);
        }

        // If the error is not an instance of Error, throw a new error
        throw new Error('Failed to get reservations');
    }
}