import type { Metadata } from "next";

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

export async function generateMetadata({ params }: { params: Promise<IParams> }): Promise<Metadata> {
    try {
        const listing = await getListingById(await params);
        if (!listing) {
            return {};
        }

        // Don't describe hidden or archived listings (listing visibility, #23)
        const visibility = (listing as { visibility?: string | null }).visibility;
        if (visibility && visibility !== "published") {
            return {};
        }

        const description = listing.description.length > 160
            ? `${listing.description.slice(0, 157).trimEnd()}...`
            : listing.description;
        const url = `/listings/${listing.id}`;

        return {
            title: listing.title,
            description,
            alternates: { canonical: url },
            openGraph: {
                title: listing.title,
                description,
                url,
                images: [{ url: listing.imageSrc, alt: listing.title }],
            },
            twitter: {
                card: "summary_large_image",
                title: listing.title,
                description,
                images: [listing.imageSrc],
            },
        };
    } catch {
        return {};
    }
}

const ListingPage = async ({ params }: { params: Promise<IParams> }) => {
    const resolvedParams = await params; // This is a server component so cannot use hooks here
    const listing = await getListingById(resolvedParams);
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