import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import getReservations from '../actions/getReservations';
import getListings from '../actions/getListings';
import ReservationsClient from './ReservationsClient';

const ReservationsPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Log in to see this page"
                    subtitle="This page is part of your account."
                    showLogin
                />
            </ClientOnly>
        );
    }

    const reservations = await getReservations({
        authorId: currentUser.id,
        isAdmin: currentUser.isAdmin,
    });

    // Every home gets a calendar row, even with nothing booked (archived ones don't)
    const listings = currentUser.isAdmin
        ? (await getListings({}, { includeHidden: true }))
            .filter((listing) => listing.visibility !== 'archived')
            .map(({ id, title }) => ({ id, title }))
        : [];

    if (reservations.length === 0 && listings.length === 0) {
        return (
            <ClientOnly>
                <EmptyState 
                    title='No reservations yet'
                    subtitle="Accepted bookings and stays synced from Airbnb will appear here."
                    compact
                />
            </ClientOnly>
        )
    };

    return (
        <ClientOnly>
            <ReservationsClient
                reservations={reservations}
                listings={listings}
                currentUser={currentUser}
            />
        </ClientOnly>
    )
};

export default ReservationsPage;