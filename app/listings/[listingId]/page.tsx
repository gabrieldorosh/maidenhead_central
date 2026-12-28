import type { Metadata } from "next";

import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";

import { notFound, redirect } from "next/navigation";
import { after } from "next/server";

import ListingClient from "./ListingClient";
import getReservations from "@/app/actions/getReservations";
import { isPubliclyVisible } from "@/app/libs/listingVisibility";
import { COOLDOWN, syncIfStale } from "@/app/libs/calendarFreshness";
import prisma from "@/app/libs/prismadb";
import { listingPath, listingSlug } from "@/app/libs/listingAddress";
import JsonLd from "@/app/components/JsonLd";
import { homeData } from "@/app/libs/structuredData";
import { siteUrl } from "@/app/libs/siteUrl";
import { PROPERTY_TOWN } from "@/app/libs/siteLocation";
import { dayParam, guestsParam } from "@/app/libs/pricing";
import { whatsappLink } from "@/app/libs/whatsapp";
import { getPublicWhatsAppSettings } from "@/app/libs/whatsapp.server";
import { getPublicReviews } from "@/app/libs/reviews.server";
import { stripMarkdown } from "@/app/components/Markdown";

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

        const plain = stripMarkdown(listing.description);
        const description = plain.length > 160
            ? `${plain.slice(0, 157).trimEnd()}...`
            : plain;
        const url = listingPath(listing);

        return {
            title: `${listing.title}, ${listing.roomCount}-bedroom home in ${PROPERTY_TOWN}`,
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

const ListingPage = async ({ params, searchParams }: { params: Promise<IParams>; searchParams: Promise<Record<string, string | string[] | undefined>> }) => {
    const resolvedParams = await params; // This is a server component so cannot use hooks here
    // Guests from a search, so the price shown is for that many people
    const query = await searchParams;
    const searchedGuests = guestsParam(query?.guests);
    const listing = await getListingById(resolvedParams);
    const currentUser = await getCurrentUser();

    // Hidden and archived listings are only visible to admins
    if (!listing || (!isPubliclyVisible(listing) && !currentUser?.isAdmin)) {
        notFound();
    }

    // Links with the id or an earlier address move to the current one. Not a
    // permanent redirect: browsers remember those, and addresses can change back.
    if (resolvedParams.listingId !== listingSlug(listing)) {
        const search = new URLSearchParams(
            Object.entries(query ?? {}).flatMap(([key, value]) => [value ?? []].flat().map((v) => [key, v]))
        ).toString();
        redirect(`${listingPath(listing)}${search ? `?${search}` : ''}`);
    }

    // Once the page is sent, so visitors don't wait: keeps the dates fresh for the next look
    after(() => syncIfStale(listing.id, COOLDOWN.visit));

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
            {isPubliclyVisible(listing) && <JsonLd data={homeData(listing, stayRules, siteUrl())} />}
            <ListingClient
                listing={listing}
                reservations={reservations}
                currentUser={currentUser}
                stayRules={stayRules}
                reviews={await getPublicReviews(listing.id)}
                whatsappHref={whatsappLink(await getPublicWhatsAppSettings(), listing)}
                initialGuests={searchedGuests ? Math.min(searchedGuests, listing.guestCount) : null}
                initialStay={{ start: dayParam(query?.startDate), end: dayParam(query?.endDate) }}
            />
        </>
    )
}

export default ListingPage;