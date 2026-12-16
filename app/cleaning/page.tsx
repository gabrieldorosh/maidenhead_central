import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import prisma from '../libs/prismadb';
import { getTurnovers } from '../libs/cleaningSchedule.server';
import { getCleaningFee } from '../libs/cleaningSchedule';
import CleaningClient from './CleaningClient';

export const dynamic = 'force-dynamic';

const DAYS_AHEAD = 60;

const CleaningPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser || (!currentUser.isAdmin && !currentUser.isCleaner)) {
        return (
            <ClientOnly>
                <EmptyState title="Unauthorized" subtitle="Only cleaners and admins can see the cleaning schedule." />
            </ClientOnly>
        );
    }

    // Admins see every property; cleaners only the ones they're assigned to
    const listingIds = currentUser.isAdmin ? null : currentUser.cleanerListingIds;
    const [turnovers, listings] = await Promise.all([
        getTurnovers(listingIds, DAYS_AHEAD),
        prisma.listing.findMany({
            where: listingIds ? { id: { in: listingIds } } : {},
            select: { id: true, title: true },
        }),
    ]);

    if (!currentUser.isAdmin && listings.length === 0) {
        return (
            <ClientOnly>
                <EmptyState title="No properties yet" subtitle="An admin needs to assign you to a property." />
            </ClientOnly>
        );
    }

    return (
        <ClientOnly>
            <CleaningClient
                turnovers={turnovers}
                listingTitles={Object.fromEntries(listings.map((l) => [l.id, l.title]))}
                fee={getCleaningFee()}
                daysAhead={DAYS_AHEAD}
            />
        </ClientOnly>
    );
};

export default CleaningPage;
