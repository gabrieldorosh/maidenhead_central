import EmptyState from "../components/EmptyState";

import getCurrentUser from "../actions/getCurrentUser";
import getReservations from "../actions/getReservations";
import TripsClient from "./TripsClient";
import PageLoader from "@/app/components/PageLoader";
import quickPage from "@/app/components/quickPage";

export const metadata = { title: 'My trips' };

const TripsPage = async () => {
    const currentUser = await getCurrentUser();

    // Shouldn't be able to get here without a user but just in case
    if (!currentUser) {
        return (
            <EmptyState 
                title="Log in to see this page"
                subtitle="This page is part of your account."
                showLogin
            />
        )
    }

    const reservations = await getReservations({
        userId: currentUser.id
    });

    // If the user has no reservations, show an empty state
    if (reservations.length === 0) {
        return (
            <EmptyState 
                title="No trips yet"
                subtitle="When you book a stay, the dates and details will appear here."
                actionLabel="Browse homes"
                compact
            />
        )
    }

    return (
        <TripsClient
            reservations={reservations}
            currentUser={currentUser}
        />
    )
}

export default quickPage(TripsPage, <PageLoader />);
