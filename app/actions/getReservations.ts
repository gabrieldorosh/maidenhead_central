import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';
import { ReservationQuery } from '../types';

interface IParams {
    listingId?: string;
    userId?: string;
    authorId?: string;
    // With authorId: admins see reservations for every listing, not just their own
    isAdmin?: boolean;
}

export default async function getReservations(
    params: IParams
) {
    try {
        const { listingId, userId, authorId, isAdmin } = params;

        const query: ReservationQuery = {};

        // Find all reservations for this listing
        if (listingId) {
            query.listingId = listingId;
        }

        // Find all reservations for this user
        if (userId) {
            query.userId = userId;
        }

        // Find all reservations for listings for this host
        if (authorId) {
            query.listing = manageableListingWhere({ id: authorId, isAdmin });
        }

        const reservations = await prisma.reservation.findMany({
            where: query,
            include: {
                listing: true,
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
                listing: {
                    ...reservation.listing,
                    icsUrl: null, // secret
                    icalExportToken: null, // secret
                    createdAt: reservation.listing.createdAt.toISOString(),
                    lastIcsSyncAt: reservation.listing.lastIcsSyncAt?.toISOString() || null,
                    lastIcsSyncSummary: null,
                    lastIcsSyncError: null,
                    lastIcsSyncErrorAt: null,
                }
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