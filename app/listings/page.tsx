import EmptyState from "../components/EmptyState";
import ListingsClient from "./ListingsClient";

import getCurrentUser from "../actions/getCurrentUser";
import getListings from "../actions/getListings";
import PageLoader from "@/app/components/PageLoader";
import quickPage from "@/app/components/quickPage";

export const metadata = { title: 'Homes' };

const ListingsPage = async () => {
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

    if (!currentUser.isAdmin) {
        return (
            <EmptyState 
                title="You don't have access to this page"
                subtitle="Only admins can manage listings."
            />
        )
    }

    // Admins manage every listing, not only ones they created
    const listings = await getListings({}, { includePrivate: true, includeHidden: true });

    // If the user has no reservations, show an empty state
    if (listings.length === 0) {
        return (
            <EmptyState 
                title="No listings yet"
                subtitle="Add your first property from the menu with Add a property."
                compact
            />
        )
    }

    return (
        <ListingsClient
            listings={listings}
        />
    )
}

export default quickPage(ListingsPage, <PageLoader />);
