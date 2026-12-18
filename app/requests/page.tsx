import EmptyState from '../components/EmptyState';
import ClientOnly from '../components/ClientOnly';

import getCurrentUser from '../actions/getCurrentUser';
import getBookingRequests from '../actions/getBookingRequests';
import RequestsClient from './RequestsClient';

export const dynamic = 'force-dynamic';

const RequestsPage = async () => {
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

    const requests = await getBookingRequests({ hostId: currentUser.id, isAdmin: currentUser.isAdmin });

    if (requests.length === 0) {
        return (
            <ClientOnly>
                <EmptyState
                    title="No booking requests yet"
                    subtitle="When a guest sends a request from a listing page, it will appear here for you to accept or decline."
                    compact
                />
            </ClientOnly>
        );
    }

    return (
        <ClientOnly>
            <RequestsClient requests={requests} />
        </ClientOnly>
    );
};

export default RequestsPage;
