import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { getCleaners, getOwnPay, getPastTurnovers, getTurnovers, withAssignments } from '../libs/cleaningSchedule.server';
import CleaningClient from './CleaningClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Cleaning schedule' };

const DAYS_AHEAD = 60;

const CleaningPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser || (!currentUser.isAdmin && !currentUser.isCleaner)) {
        return (
            <EmptyState title="You don't have access to this page" subtitle="Only cleaners and admins can see the cleaning schedule." />
        );
    }

    // Admins see every property; cleaners the ones they're assigned to
    const listingIds = currentUser.isAdmin ? null : currentUser.cleanerListingIds;
    const [turnovers, past, listings] = await Promise.all([
        getTurnovers(listingIds, DAYS_AHEAD).then(withAssignments),
        currentUser.isAdmin ? getPastTurnovers(DAYS_AHEAD).then(withAssignments) : [],
        prisma.listing.findMany({
            where: listingIds ? { id: { in: listingIds } } : {},
            select: { id: true, title: true },
        }),
    ]);

    if (!currentUser.isAdmin && listings.length === 0) {
        return (
            <EmptyState title="No properties yet" subtitle="An admin needs to assign you to a property before your schedule appears here." compact />
        );
    }

    // Who cleans and what they're paid: hosts only
    const all = [...turnovers, ...past];
    const [cleaners, ownPay] = currentUser.isAdmin
        ? await Promise.all([
            getCleaners([...new Set(all.flatMap((t) => t.cleanerId ?? []))]),
            getOwnPay(all.map((t) => t.key)),
        ])
        : [[], {}];

    // Cleaners see their own cleans, and ones nobody has been given yet
    const visible = currentUser.isAdmin
        ? turnovers
        : turnovers.filter((t) => t.cleanerId === currentUser.id || t.cleanerId === null);

    return (
        <CleaningClient
            upcoming={visible}
            past={past}
            ownPay={ownPay}
            listingTitles={Object.fromEntries(listings.map((l) => [l.id, l.title]))}
            cleaners={cleaners}
            isAdmin={currentUser.isAdmin}
            currentUserId={currentUser.id}
            days={DAYS_AHEAD}
        />
    );
};

export default quickPage(CleaningPage, <PageLoader />);
