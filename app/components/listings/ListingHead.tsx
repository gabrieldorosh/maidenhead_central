'use client';

import { PROPERTY_AREA } from "@/app/libs/siteLocation";
import { SafeUser } from "@/app/types";
import Image from "next/image";
import FavouriteButton from "../FavouriteButton";

interface ListingHeadProps {
    title: string,
    imageSrc: string,
    id: string,
    currentUser?: SafeUser | null;
}

const ListingHead: React.FC<ListingHeadProps> = ({
    title,
    imageSrc,
    id,
    currentUser,
}) => {
    return (
        <>
            <div>
                <h1 className="property-title text-3xl font-semibold leading-[1.08] text-slate-900 md:text-4xl">
                    {title}
                </h1>
                <p className="mt-2 text-sm text-slate-600 md:text-base">
                    {PROPERTY_AREA}
                </p>
            </div>
            <div className="relative mt-4 h-[56vh] w-full overflow-hidden rounded-[1.75rem] border border-[#ddd2bf] shadow-[0_20px_40px_-30px_rgba(17,36,46,0.75)]">
                <Image
                    alt={title}
                    src={imageSrc}
                    fill
                    preload
                    fetchPriority="high"
                    sizes="(max-width: 1280px) 100vw, 1280px"
                    className="object-cover w-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                <div className="absolute top-5 right-5">
                <FavouriteButton
                    listingId={id}
                    currentUser={currentUser}
                />
                </div>
            </div>  
        </>
    )
}

export default ListingHead;