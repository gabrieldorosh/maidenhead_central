import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";

import ClientOnly from "@/app/components/ClientOnly";
import EmptyState from "@/app/components/EmptyState";

import ListingClient from "./ListingClient";
import getReservations from "@/app/actions/getReservations";
import { isPubliclyVisible } from "@/app/libs/listingVisibility";

interface IParams {
    listingId?: string;
}

const ListingPage = async ({ params }: { params: IParams }) => { // This is a server component so cannot use hooks here
    const listing = await getListingById(params);
    const currentUser = await getCurrentUser();

    // Hidden and archived listings are only visible to admins
    if (!listing || (!isPubliclyVisible(listing) && !currentUser?.isAdmin)) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Listing not found"
                    subtitle="The listing you are looking for does not exist."
                />
            </ClientOnly>
        )
    }

    const reservations = await getReservations({ listingId: listing.id });

    return (
        <ClientOnly>
            <ListingClient
                listing={listing}
                reservations={reservations}
                currentUser={currentUser}
            />
        </ClientOnly>
    )
}

export default ListingPage;