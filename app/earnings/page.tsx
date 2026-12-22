import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { getCleaningFee } from '../libs/cleaningSchedule';
import { computeEarnings, SERVICE_FEE_RATE } from '../libs/earnings';
import EarningsClient from './EarningsClient';

export const dynamic = 'force-dynamic';

interface Props {
    searchParams: Promise<{ year?: string; home?: string }>;
}

// Admin overview of booking revenue, nights and occupancy (#79)
const EarningsPage = async ({ searchParams }: Props) => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState title="You don't have access to this page" subtitle="Only admins can see earnings." />
            </ClientOnly>
        );
    }

    const params = await searchParams;
    const thisYear = new Date().getUTCFullYear();
    const parsedYear = Number(params.year);
    const year = Number.isInteger(parsedYear) && parsedYear >= 2020 && parsedYear <= thisYear + 2 ? parsedYear : thisYear;

    const listings = await prisma.listing.findMany({
        select: { id: true, title: true, visibility: true },
        orderBy: { createdAt: 'asc' },
    });
    const home = listings.find((l) => l.id === params.home) ?? null;
    // All homes except archived ones, unless an archived home is picked
    const listingIds = home ? [home.id] : listings.filter((l) => l.visibility !== 'archived').map((l) => l.id);

    const from = new Date(Date.UTC(year - 1, 11, 31));
    const to = new Date(Date.UTC(year + 1, 0, 2));
    const reservations = await prisma.reservation.findMany({
        where: { listingId: { in: listingIds }, startDate: { lt: to }, endDate: { gt: from } },
        select: { id: true, listingId: true, startDate: true, endDate: true, totalPrice: true, source: true, isBlock: true },
    });
    const requests = await prisma.bookingRequest.findMany({
        where: { reservationId: { in: reservations.map((r) => r.id) } },
        select: { reservationId: true, paymentStatus: true },
    });

    const cancelled = await prisma.bookingRequest.findMany({
        where: { listingId: { in: listingIds }, status: 'CANCELLED', paymentStatus: 'PAID', startDate: { gte: from, lt: to } },
        select: { listingId: true, startDate: true, totalPrice: true, refundAmount: true },
    });

    const fee = getCleaningFee();
    const earnings = computeEarnings({
        year,
        listingIds,
        reservations,
        requests,
        cancelled,
        cleaningFee: fee.amount,
    });

    return (
        <ClientOnly>
            <EarningsClient
                earnings={earnings}
                homes={listings.map(({ id, title, visibility }) => ({ id, title, archived: visibility === 'archived' }))}
                selectedHome={home?.id ?? null}
                thisYear={thisYear}
                cleaningFee={fee}
                serviceFeeRate={SERVICE_FEE_RATE}
            />
        </ClientOnly>
    );
};

export default EarningsPage;
