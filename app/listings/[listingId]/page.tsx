import type { Metadata } from "next";

import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";

import { notFound, redirect } from "next/navigation";
import { after } from "next/server";

import ListingClient from "./ListingClient";
import getBookedDates from "@/app/actions/getBookedDates";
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
import { getReplyTime } from "@/app/libs/replyTime.server";
import { getPublicReviews } from "@/app/libs/reviews.server";
import Markdown, { stripMarkdown } from "@/app/components/Markdown";
import { ListingPageSkeleton } from "@/app/components/Skeletons";
import quickPage from "@/app/components/quickPage";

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
    const [listing, currentUser] = await Promise.all([getListingById(resolvedParams), getCurrentUser()]);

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

    const [reservations, stayRules, reviews, whatsapp, replyTime] = await Promise.all([
        getBookedDates(listing.id),
        // Only the public parts of the check-in details: never the address, Wi-Fi or arrival notes
        prisma.listingGuestInfo.findUnique({
            where: { listingId: listing.id },
            select: { houseRules: true, charges: true, petsAllowed: true, checkInTime: true, checkOutTime: true },
        }),
        getPublicReviews(listing.id),
        getPublicWhatsAppSettings(),
        getReplyTime(),
    ]);

    return (
        <>
            {isPubliclyVisible(listing) && <JsonLd data={homeData(listing, stayRules, siteUrl())} />}
            <ListingClient
                listing={listing}
                about={<Markdown className="mt-2 text-[1.05rem] leading-relaxed text-slate-700">{listing.description}</Markdown>}
                reservations={reservations}
                currentUser={currentUser}
                stayRules={stayRules}
                reviews={reviews}
                replyTime={replyTime}
                whatsappHref={whatsappLink(whatsapp, listing)}
                initialGuests={searchedGuests ? Math.min(searchedGuests, listing.guestCount) : null}
                initialStay={{ start: dayParam(query?.startDate), end: dayParam(query?.endDate) }}
            />
        </>
    )
}

export default quickPage(ListingPage, <ListingPageSkeleton />);
