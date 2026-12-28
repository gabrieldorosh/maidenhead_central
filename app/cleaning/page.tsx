import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { getCleaners, getTurnovers, withAssignments } from '../libs/cleaningSchedule.server';
import CleaningClient from './CleaningClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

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
    const [turnovers, listings, cleaners] = await Promise.all([
        getTurnovers(listingIds, DAYS_AHEAD).then(withAssignments),
        prisma.listing.findMany({
            where: listingIds ? { id: { in: listingIds } } : {},
            select: { id: true, title: true },
        }),
        currentUser.isAdmin ? getCleaners() : Promise.resolve([]),
    ]);

    if (!currentUser.isAdmin && listings.length === 0) {
        return (
            <EmptyState title="No properties yet" subtitle="An admin needs to assign you to a property before your schedule appears here." compact />
        );
    }

    // Cleaners see their own cleans, and ones nobody has been given yet
    const visible = currentUser.isAdmin
        ? turnovers
        : turnovers.filter((t) => t.cleanerId === currentUser.id || t.cleanerId === null);

    return (
        <CleaningClient
            turnovers={visible}
            listingTitles={Object.fromEntries(listings.map((l) => [l.id, l.title]))}
            cleaners={cleaners.map((c) => ({ id: c.id, name: c.name || c.email || 'Cleaner' }))}
            isAdmin={currentUser.isAdmin}
            currentUserId={currentUser.id}
            daysAhead={DAYS_AHEAD}
        />
    );
};

export default quickPage(CleaningPage, <PageLoader />);
