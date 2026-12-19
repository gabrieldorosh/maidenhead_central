'use client';

import { PROPERTY_AREA } from "@/app/libs/siteLocation";
import { SafeUser } from "@/app/types";
import FavouriteButton from "../FavouriteButton";
import { FAVOURITES_ENABLED } from "@/app/libs/features";
import ListingGallery from "./ListingGallery";

interface ListingHeadProps {
    title: string,
    imageSrc: string,
    images?: string[],
    id: string,
    areaName?: string | null,
    currentUser?: SafeUser | null;
}

const ListingHead: React.FC<ListingHeadProps> = ({
    title,
    imageSrc,
    images = [],
    areaName,
    id,
    currentUser,
}) => {
    const photos = [imageSrc, ...images.filter((src) => src && src !== imageSrc)];

    return (
        <>
            <div className="flex items-start justify-between gap-4">
                <div>
                    <h1 className="section-title text-3xl leading-[1.08] md:text-[2.6rem]">
                        {title}
                    </h1>
                    <p className="mt-1 text-slate-600">{areaName ?? PROPERTY_AREA}</p>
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
