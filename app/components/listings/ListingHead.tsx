'use client';

import { PROPERTY_AREA } from "@/app/libs/siteLocation";
import { SafeUser } from "@/app/types";
import FavouriteButton from "../FavouriteButton";
import { FAVOURITES_ENABLED } from "@/app/libs/features";
import ListingGallery from "./ListingGallery";
import { IoStar } from "react-icons/io5";
import { PublicReview, averageRating, reviewCount } from "@/app/libs/reviews";

interface ListingHeadProps {
    title: string,
    imageSrc: string,
    images?: string[],
    id: string,
    areaName?: string | null,
    reviews?: PublicReview[],
    currentUser?: SafeUser | null;
}

const ListingHead: React.FC<ListingHeadProps> = ({
    title,
    imageSrc,
    images = [],
    areaName,
    reviews = [],
    id,
    currentUser,
}) => {
    const average = averageRating(reviews);
    const photos = [imageSrc, ...images.filter((src) => src && src !== imageSrc)];

    return (
        <>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="section-title text-3xl leading-[1.08] md:text-[2.6rem]">
                        {title}
                    </h1>
                    <p className="mt-1 text-slate-600">{areaName ?? PROPERTY_AREA}</p>
                    {average && (
                        <a href="#reviews" className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-slate-600 hover:text-primary">
                            <IoStar size={16} className="text-gold" aria-hidden="true" />
                            <span className="font-bold text-ink">{average}</span>
                            <span className="underline">{reviewCount(reviews.length)}</span>
                        </a>
                    )}
                </div>
                {FAVOURITES_ENABLED && <FavouriteButton listingId={id} currentUser={currentUser} />}
            </div>
            <div className="mt-5">
                <ListingGallery title={title} photos={photos} />
            </div>
        </>
    )
}

export default ListingHead;
