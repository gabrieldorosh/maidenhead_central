import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";
import { getHostReviews } from "@/app/libs/reviews.server";
import EmptyState from "@/app/components/EmptyState";
import ListingManageClient from "./ListingManageClient";
import PageLoader from "@/app/components/PageLoader";
import quickPage from "@/app/components/quickPage";

export const metadata = { title: 'Edit home' };

interface IParams {
    listingId?: string;
}

const ListingManagePage = async ({ params }: { params: Promise<IParams> }) => {
    const { listingId } = await params;
    const [currentUser, listing] = await Promise.all([getCurrentUser(), getListingById({ listingId }, { includePrivate: true })]);

    if (!currentUser) {
        return (
            <EmptyState 
                title="Log in to see this page"
                subtitle="This page is part of your account."
                showLogin
            />
        );
    }

    if (!listing) {
        return (
            <EmptyState 
                title="Listing not found"
                subtitle="This home may have been removed, or the link is wrong."
            />
        );
    }

    if (!currentUser.isAdmin) {
        return (
            <EmptyState 
                title="You don't have access to this page"
                subtitle="Only admins can manage listings."
            />
        );
    }

    return (
        <ListingManageClient 
            listing={listing}
            reviews={await getHostReviews(listing.id)}
        />
    );
};

export default quickPage(ListingManagePage, <PageLoader />);
