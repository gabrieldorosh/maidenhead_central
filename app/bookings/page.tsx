import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import getBookingRequests from '../actions/getBookingRequests';
import getReservations from '../actions/getReservations';
import BookingsClient from './BookingsClient';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Bookings' };

// Requests to answer and every stay across the homes, on one page
const BookingsPage = async () => {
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

    const [requests, reservations] = await Promise.all([
        getBookingRequests({ hostId: currentUser.id, isAdmin: currentUser.isAdmin }),
        getReservations({ authorId: currentUser.id, isAdmin: currentUser.isAdmin }),
    ]);

    return (
        <ClientOnly>
            <BookingsClient requests={requests} reservations={reservations} />
        </ClientOnly>
    );
};

export default BookingsPage;
