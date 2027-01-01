import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { computeBookingStats, computeUpcoming } from '../libs/bookingStats';
import { computeEarnings } from '../libs/earnings';
import { getYearEarnings, readYearAndHome, YearHomeParams } from '../libs/earnings.server';
import { isPractice } from '../libs/replyTime';
import { getTeamEmails } from '../libs/replyTime.server';
import { computeRequestStats } from '../libs/requestStats';
import { buildPeriod, change, countByDate, readPeriod, span, sum } from '../libs/traffic';
import { getTraffic } from '../libs/traffic.server';
import { DAY_MS, ukDateKey } from '../libs/ukTime';
import type { BookingsViewProps } from './BookingsView';
import { nightsOf } from './figures';
import InsightsClient from './InsightsClient';
import type { WebsiteViewProps } from './WebsiteView';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Analytics' };

interface Params extends YearHomeParams {
    view?: string;
    days?: string;
}

type Chosen = Awaited<ReturnType<typeof readYearAndHome>>;

// Booking requests sent in a period, without hosts' own practice ones
async function getRequests(from: Date, to: Date) {
    const [requests, teamEmails] = await Promise.all([
        prisma.bookingRequest.findMany({
            where: { createdAt: { gte: from, lt: to } },
            select: {
                listingId: true, status: true, paymentStatus: true, createdAt: true, startDate: true,
                answeredAt: true, practice: true, guestEmail: true, guestCount: true,
            },
        }),
        getTeamEmails(),
    ]);
    return requests.filter((request) => !isPractice(request, teamEmails));
}

async function getWebsite({ listings, listingIds, homes, selectedHome }: Chosen, days?: string): Promise<WebsiteViewProps> {
    const now = new Date();
    const periodKey = readPeriod(days);
    const period = buildPeriod(periodKey, now);
    const from = new Date(span(period.current, now).since);
    const earliest = new Date(period.previous?.[0] ?? from);
    const home = listings.find((l) => l.id === selectedHome) ?? null;

    const [traffic, requests, messages] = await Promise.all([
        getTraffic(period, listings.filter((l) => listingIds.includes(l.id)), home, now),
        // A day early, as requests go by UK time
        getRequests(new Date(earliest.getTime() - DAY_MS), new Date(now.getTime() + DAY_MS)),
        prisma.enquiry.count({ where: { createdAt: { gte: from }, ...(home && { listingId: home.id }) } }),
    ]);
    const sent = requests.filter((r) => listingIds.includes(r.listingId)).map((r) => r.createdAt);

    return {
        traffic,
        requests: { current: countByDate(period.current, sent), before: period.previous && countByDate(period.previous, sent) },
        messages, period, periodKey, homes, selectedHome,
    };
}

async function getBookings({ year, thisYear, listings, listingIds, homes, selectedHome }: Chosen): Promise<BookingsViewProps> {
    const now = new Date();
    const today = ukDateKey(now);
    // Months that have ended: the rest are still filling up, so they aren't compared
    const monthsDone = year < thisYear ? 12 : year > thisYear ? 0 : Number(today.slice(5, 7)) - 1;
    const [earnings, earningsBefore, requests, reservations] = await Promise.all([
        getYearEarnings(year, listingIds),
        getYearEarnings(year - 1, listingIds),
        // Every earlier one, to tell who has stayed before; a day over, as months go by UK time
        getRequests(new Date(0), new Date(Date.UTC(year + 1, 0, 2))),
        prisma.reservation.findMany({
            where: {
                startDate: { lt: new Date(Math.max(Date.UTC(year + 1, 0, 2), now.getTime() + 91 * DAY_MS)) },
                endDate: { gt: new Date(Date.UTC(year - 2, 11, 31)) },
            },
            select: { id: true, listingId: true, startDate: true, endDate: true, totalPrice: true, source: true, isBlock: true },
        }),
    ]);

    return {
        current: { earnings, requests: computeRequestStats(year, listingIds, requests) },
        previous: { earnings: earningsBefore, requests: computeRequestStats(year - 1, listingIds, requests) },
        stats: computeBookingStats(year, listingIds, reservations, requests),
        monthsDone,
        statsBefore: computeBookingStats(year - 1, listingIds, reservations, requests),
        upcoming: year === thisYear ? [30, 60, 90].map((days) => computeUpcoming(today, days, listingIds, reservations)) : null,
        perHome: Object.fromEntries(listings.map(({ id }) => {
            const yearOf = (y: number) => computeEarnings({ year: y, listingIds: [id], reservations, requests: [] });
            const { totals, months } = yearOf(year);
            const nightsDone = (all: typeof months) => sum(all.slice(0, monthsDone).map(nightsOf));
            return [id, {
                revenue: totals.revenue.total,
                change: change(nightsDone(months), nightsDone(yearOf(year - 1).months)),
                nights: nightsOf(totals),
                occupancy: totals.occupancy,
                averageNight: computeBookingStats(year, [id], reservations, []).averageNight,
            }];
        })),
        homes, selectedHome, thisYear,
    };
}

// Admin analytics: how people use the website, and how the homes' bookings are going
const InsightsPage = async ({ searchParams }: { searchParams: Promise<Params> }) => {
    const currentUser = await getCurrentUser();
    if (!currentUser?.isAdmin) {
        return (
            <EmptyState title="You don't have access to this page" subtitle="Only admins can see analytics." />
        );
    }

    const params = await searchParams;
    const chosen = await readYearAndHome(params);
    // A link with a year is from the bookings filters
    return params.view === 'bookings' || (params.year && params.view !== 'website')
        ? <InsightsClient view="bookings" bookings={await getBookings(chosen)} />
        : <InsightsClient view="website" website={await getWebsite(chosen, params.days)} />;
};

export default quickPage(InsightsPage, <PageLoader />);
