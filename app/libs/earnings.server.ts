import prisma from './prismadb';
import { getCleaningFee } from './cleaningSchedule';
import { computeEarnings } from './earnings';

export interface YearHomeParams {
    year?: string;
    home?: string;
}

// The year and home picked on the earnings and analytics pages
export async function readYearAndHome(params: YearHomeParams) {
    const thisYear = new Date().getUTCFullYear();
    const parsedYear = Number(params.year);
    const year = Number.isInteger(parsedYear) && parsedYear >= 2020 && parsedYear <= thisYear + 2 ? parsedYear : thisYear;

    const listings = await prisma.listing.findMany({
        select: { id: true, title: true, slug: true, oldSlugs: true, visibility: true },
        orderBy: { createdAt: 'asc' },
    });
    const home = listings.find((l) => l.id === params.home) ?? null;
    // All homes except archived ones, unless an archived home is picked
    const listingIds = home ? [home.id] : listings.filter((l) => l.visibility !== 'archived').map((l) => l.id);

    return {
        year,
        thisYear,
        listings,
        listingIds,
        selectedHome: home?.id ?? null,
        homes: listings.map(({ id, title, visibility }) => ({ id, title, archived: visibility === 'archived' })),
    };
}

export async function getYearEarnings(year: number, listingIds: string[]) {
    const from = new Date(Date.UTC(year - 1, 11, 31));
    const to = new Date(Date.UTC(year + 1, 0, 2));
    const [reservations, requests, cancelled] = await Promise.all([
        prisma.reservation.findMany({
            where: { listingId: { in: listingIds }, startDate: { lt: to }, endDate: { gt: from } },
            select: { id: true, listingId: true, startDate: true, endDate: true, totalPrice: true, source: true, isBlock: true },
        }),
        // A booking and its reservation have the same dates, so this finds
        // every reservation's booking without waiting for the list of them
        prisma.bookingRequest.findMany({
            where: { listingId: { in: listingIds }, status: 'ACCEPTED', startDate: { lt: to }, endDate: { gt: from } },
            select: { reservationId: true, paymentStatus: true },
        }),
        prisma.bookingRequest.findMany({
            where: { listingId: { in: listingIds }, status: 'CANCELLED', paymentStatus: 'PAID', startDate: { gte: from, lt: to } },
            select: { listingId: true, startDate: true, totalPrice: true, refundAmount: true },
        }),
    ]);

    return computeEarnings({ year, listingIds, reservations, requests, cancelled, cleaningFee: getCleaningFee().amount });
}
