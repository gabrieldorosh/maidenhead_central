import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { getYearEarnings, readYearAndHome, YearHomeParams } from '../libs/earnings.server';
import { getListingViews } from '../libs/listingViews';
import { computeRequestStats } from '../libs/requestStats';
import InsightsClient from './InsightsClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Analytics' };

interface Props {
    searchParams: Promise<YearHomeParams>;
}

// Admin chart of revenue, nights, occupancy and booking requests, and how the homes compare
const InsightsPage = async ({ searchParams }: Props) => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <EmptyState title="You don't have access to this page" subtitle="Only admins can see analytics." />
        );
    }

    const { year, thisYear, listings, listingIds, homes, selectedHome } = await readYearAndHome(await searchParams);
    const [earnings, earningsBefore, requests, views] = await Promise.all([
        getYearEarnings(year, listingIds),
        getYearEarnings(year - 1, listingIds),
        // This year and the one before; a day either side, as months go by UK time
        prisma.bookingRequest.findMany({
            where: { createdAt: { gte: new Date(Date.UTC(year - 2, 11, 31)), lt: new Date(Date.UTC(year + 1, 0, 2)) } },
            select: { listingId: true, status: true, paymentStatus: true, createdAt: true },
        }),
        getListingViews(listings),
    ]);

    return (
        <InsightsClient
            current={{ earnings, requests: computeRequestStats(year, listingIds, requests) }}
            previous={{ earnings: earningsBefore, requests: computeRequestStats(year - 1, listingIds, requests) }}
            views={views}
            homes={homes}
            selectedHome={selectedHome}
            thisYear={thisYear}
        />
    );
};

export default quickPage(InsightsPage, <PageLoader />);
