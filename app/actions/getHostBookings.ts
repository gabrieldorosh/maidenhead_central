import prisma from '@/app/libs/prismadb';
import { manageableListingWhere } from '@/app/libs/admin';
import { countPastStays, firstCheckOut } from '@/app/libs/hostBookings';
import { ukDateKey } from '@/app/libs/ukTime';
import getBookingRequests from './getBookingRequests';
import getReservations from './getReservations';

/**
 * Everything on the Bookings page, in two parts: what needs an answer or is
 * still to come, and a promise for past and cancelled stays. Those only grow,
 * and are behind their own tabs, so the page doesn't wait for them.
 */
export default async function getHostBookings(manager: { id: string; isAdmin?: boolean }) {
    const listing = manageableListingWhere(manager);
    const since = firstCheckOut(ukDateKey());
    const stays = { authorId: manager.id, isAdmin: manager.isAdmin };

    const acceptedQuery = prisma.bookingRequest.findMany({
        where: { status: 'ACCEPTED', listing },
        select: { listingId: true, startDate: true, endDate: true, reservationId: true, doorCodeEncrypted: true },
    });
    const [accepted, requests, reservations, pastReservations, closedCount] = await Promise.all([
        acceptedQuery,
        acceptedQuery.then((all) => getBookingRequests(manager, all, {
            OR: [{ status: 'PENDING' }, { status: 'ACCEPTED', endDate: { gte: since } }],
        })),
        getReservations({ ...stays, endDate: { gte: since } }),
        prisma.reservation.findMany({
            where: { listing, endDate: { lt: since } },
            select: { id: true, source: true, totalPrice: true, isBlock: true },
        }),
        prisma.bookingRequest.count({ where: { status: { in: ['DECLINED', 'CANCELLED'] }, listing } }),
    ]);

    const past = Promise.all([
        getBookingRequests(manager, accepted, {
            OR: [{ status: { in: ['DECLINED', 'CANCELLED'] } }, { status: 'ACCEPTED', endDate: { lt: since } }],
        }),
        getReservations({ ...stays, endDate: { lt: since } }),
    ]).then(([requests, reservations]) => ({ requests, reservations }));
    // The tab that opens it shows the error; nobody opening it isn't one
    past.catch(() => {});

    return {
        requests,
        reservations,
        pastCount: countPastStays(accepted.filter((stay) => stay.endDate < since), pastReservations),
        closedCount,
        past,
    };
}

export type PastBookings = Awaited<Awaited<ReturnType<typeof getHostBookings>>['past']>;
