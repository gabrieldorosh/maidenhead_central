import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";
import { getHostReviews } from "@/app/libs/reviews.server";
import ClientOnly from "@/app/components/ClientOnly";
import EmptyState from "@/app/components/EmptyState";
import ListingManageClient from "./ListingManageClient";

interface IParams {
    listingId?: string;
}

const ListingManagePage = async ({ params }: { params: Promise<IParams> }) => {
    const { listingId } = await params;
    const [currentUser, listing] = await Promise.all([getCurrentUser(), getListingById({ listingId }, { includePrivate: true })]);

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

    if (!listing) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="Listing not found"
                    subtitle="This home may have been removed, or the link is wrong."
                />
            </ClientOnly>
        );
    }

    if (!currentUser.isAdmin) {
        return (
            <ClientOnly>
                <EmptyState 
                    title="You don't have access to this page"
                    subtitle="Only admins can manage listings."
                />
            </ClientOnly>
        );
    }

    return (
        <ClientOnly>
            <ListingManageClient 
                listing={listing}
                reviews={await getHostReviews(listing.id)}
            />
        </ClientOnly>
    );
};

export default ListingManagePage;
