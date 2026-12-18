import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import getReservations from '../actions/getReservations';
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

    if (reservations.length === 0) {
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
                currentUser={currentUser}
            />
        </ClientOnly>
    )
};

export default ReservationsPage;