import type { Metadata } from "next";

import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";

import EmptyState from "@/app/components/EmptyState";

import ListingClient from "./ListingClient";
import getReservations from "@/app/actions/getReservations";
import { isPubliclyVisible } from "@/app/libs/listingVisibility";
import prisma from "@/app/libs/prismadb";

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
            <>
                <EmptyState 
                    title="Listing not found"
                    subtitle="This home may have been removed, or the link is wrong."
                />
            </>
        )
    }

    // Only the dates go to the browser: this page is public, and reservations
    // hold prices, and for manual bookings a guest name and note.
    const reservations = (await getReservations({ listingId: listing.id }))
        .map(({ startDate, endDate }) => ({ startDate, endDate }));

    // Only the public parts of the check-in details: never the address, Wi-Fi or arrival notes
    const stayRules = await prisma.listingGuestInfo.findUnique({
        where: { listingId: listing.id },
        select: { houseRules: true, checkInTime: true, checkOutTime: true },
    });

    return (
        <>
            <ListingClient
                listing={listing}
                reservations={reservations}
                currentUser={currentUser}
                stayRules={stayRules}
            />
        </>
    )
}

export default ListingPage;