import EmptyState from "../components/EmptyState";
import ClientOnly from "../components/ClientOnly";

import getCurrentUser from "../actions/getCurrentUser";
import getReservations from "../actions/getReservations";
import TripsClient from "./TripsClient";

const TripsPage = async () => {
    const currentUser = await getCurrentUser();

    // Shouldn't be able to get here without a user but just in case
    if (!currentUser) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Log in to see this page"
                    subtitle="This page is part of your account."
                    showLogin
                />
            </ClientOnly>
        )
    }

    const reservations = await getReservations({
        userId: currentUser.id
    });

    // If the user has no reservations, show an empty state
    if (reservations.length === 0) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="No trips yet"
                    subtitle="When you book a stay, the dates and details will appear here."
                    actionLabel="Browse homes"
                    compact
                />
            </ClientOnly>
        )
    }

    return (
        <ClientOnly>
            <TripsClient
                reservations={reservations}
                currentUser={currentUser}
            />
        </ClientOnly>
    )
}

export default TripsPage