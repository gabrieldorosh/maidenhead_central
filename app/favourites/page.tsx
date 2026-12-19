import EmptyState from "../components/EmptyState";
import ClientOnly from "../components/ClientOnly";

import getCurrentUser from "../actions/getCurrentUser";
import getFavouriteListings from "../actions/getFavouriteListings";
import FavouritesClient from "./FavouritesClient";
import { redirect } from "next/navigation";
import { FAVOURITES_ENABLED } from "../libs/features";

const ListingPage = async () => {
    // Archived: see app/libs/features.ts
    if (!FAVOURITES_ENABLED) redirect('/');

    const listings = await getFavouriteListings();
    const currentUser = await getCurrentUser();

    if (listings.length === 0) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="No saved homes yet"
                    subtitle="Tap the heart on any home to save it here for later."
                    actionLabel="Browse homes"
                />
            </ClientOnly>
        )
    }

    return (
        <ClientOnly>
            <FavouritesClient 
                listings={listings}
                currentUser={currentUser}
            />
        </ClientOnly>
    )
}

export default ListingPage;