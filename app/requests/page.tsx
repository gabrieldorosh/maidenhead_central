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
                    title="Unauthorised"
                    subtitle="You need to be logged in to view this page"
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
                    subtitle="Requests from guests will appear here"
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
