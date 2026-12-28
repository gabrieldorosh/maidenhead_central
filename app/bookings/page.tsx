import { after } from 'next/server';

import EmptyState from '../components/EmptyState';

import getCurrentUser from '../actions/getCurrentUser';
import getHostBookings from '../actions/getHostBookings';
import { COOLDOWN, syncAllIfStale } from '../libs/calendarFreshness';
import BookingsClient from './BookingsClient';
import PageLoader from '@/app/components/PageLoader';
import quickPage from '@/app/components/quickPage';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Bookings' };

// Requests to answer and every stay across the homes, on one page
const BookingsPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return (
            <EmptyState
                title="Log in to see this page"
                subtitle="This page is part of your account."
                showLogin
            />
        );
    }

    // Checks Airbnb after the page is sent; a double booking is emailed to the hosts
    if (currentUser.isAdmin) after(async () => { await syncAllIfStale(COOLDOWN.hostVisit); });

    return <BookingsClient {...await getHostBookings(currentUser)} />;
};

export default quickPage(BookingsPage, <PageLoader />);
