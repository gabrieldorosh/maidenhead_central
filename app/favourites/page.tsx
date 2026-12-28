import EmptyState from "../components/EmptyState";

import getCurrentUser from "../actions/getCurrentUser";
import getFavouriteListings from "../actions/getFavouriteListings";
import FavouritesClient from "./FavouritesClient";
import { redirect } from "next/navigation";
import { FAVOURITES_ENABLED } from "../libs/features";
import PageLoader from "@/app/components/PageLoader";
import quickPage from "@/app/components/quickPage";

const ListingPage = async () => {
    // Archived: see app/libs/features.ts
    if (!FAVOURITES_ENABLED) redirect('/');

    const listings = await getFavouriteListings();
    const currentUser = await getCurrentUser();

    if (listings.length === 0) {
        return (
            <EmptyState 
                title="No saved homes yet"
                subtitle="Tap the heart on any home to save it here for later."
                actionLabel="Browse homes"
            />
        )
    }

    return (
        <FavouritesClient 
            listings={listings}
            currentUser={currentUser}
        />
    )
}

export default quickPage(ListingPage, <PageLoader />);
