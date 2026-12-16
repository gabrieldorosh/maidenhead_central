import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";
import ClientOnly from "@/app/components/ClientOnly";
import EmptyState from "@/app/components/EmptyState";
import ListingManageClient from "./ListingManageClient";

interface IParams {
    listingId?: string;
}

const ListingManagePage = async ({ params }: { params: IParams }) => {
    const currentUser = await getCurrentUser();
    const listing = await getListingById(params, { includePrivate: true });

    if (!currentUser) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Unauthorized"
                    subtitle="You need to be logged in to manage listings."
                />
            </ClientOnly>
        );
    }

    if (!listing) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Listing not found"
                    subtitle="The listing you are looking for does not exist."
                />
            </ClientOnly>
        );
    }

    if (!currentUser.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Unauthorized"
                    subtitle="Only admins can manage listings."
                />
            </ClientOnly>
        );
    }

    return (
        <ClientOnly>
            <ListingManageClient 
                listing={listing}
                currentUser={currentUser}
            />
        </ClientOnly>
    );
};

export default ListingManagePage;
