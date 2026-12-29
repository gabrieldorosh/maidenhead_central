import prisma from './prismadb';
import { payForClean } from './cleanerPay';
import { buildTurnovers, turnoverKey } from './cleaningSchedule';
import { computeEarnings, EarningsReservation } from './earnings';
import { reservationKind } from './reservationSource';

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
    const [reservations, requests, cancelled, assignments] = await Promise.all([
        prisma.reservation.findMany({
            where: { listingId: { in: listingIds }, startDate: { lt: to }, endDate: { gt: from } },
            select: { id: true, listingId: true, startDate: true, endDate: true, totalPrice: true, source: true, isBlock: true },
        }),
        // A booking and its reservation have the same dates, so this finds
        // every reservation's booking without waiting for the list of them
        prisma.bookingRequest.findMany({
            where: { listingId: { in: listingIds }, status: 'ACCEPTED', startDate: { lt: to }, endDate: { gt: from } },
            select: { reservationId: true, paymentStatus: true, paidBefore: true },
        }),
        prisma.bookingRequest.findMany({
            where: { listingId: { in: listingIds }, status: 'CANCELLED', paymentStatus: 'PAID', startDate: { gte: from, lt: to } },
            select: { listingId: true, startDate: true, totalPrice: true, refundAmount: true },
        }),
        prisma.cleanAssignment.findMany({
            where: { listingId: { in: listingIds }, date: { gte: `${year}-01-01`, lte: `${year}-12-31` }, cleanerId: { not: null } },
            select: { key: true, cleanerId: true, pay: true },
        }),
    ]);

    return computeEarnings({
        year, listingIds, reservations, requests, cancelled,
        cleanPay: await getCleanPay(year, reservations, assignments),
    });
}

// Pay for the year's cleans. Goes through the schedule, so a clean whose
// booking was cancelled or moved isn't counted.
async function getCleanPay(
    year: number,
    reservations: EarningsReservation[],
    assignments: { key: string; cleanerId: string | null; pay: number | null }[],
) {
    if (!assignments.length) return [];
    const cleaners = await prisma.user.findMany({
        where: { id: { in: [...new Set(assignments.map((a) => a.cleanerId!))] } },
        select: { id: true, cleanerPay: true },
    });
    const usualPay = new Map(cleaners.map((c) => [c.id, c.cleanerPay]));
    const byKey = new Map(assignments.map((a) => [a.key, a]));

    const stays = reservations
        .filter((r) => reservationKind(r) !== 'blocked')
        .map((r) => ({ listingId: r.listingId, startDate: new Date(r.startDate), endDate: new Date(r.endDate) }));
    return buildTurnovers(stays, `${year}-01-01`, `${year}-12-31`).flatMap((clean) => {
        const a = byKey.get(turnoverKey(clean));
        const pay = a ? payForClean(a.cleanerId, a.pay, usualPay.get(a.cleanerId!)) : null;
        return pay === null ? [] : [{ date: clean.checkOut, pay }];
    });
}
