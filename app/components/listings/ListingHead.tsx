'use client';

import useCountries from "@/app/hooks/useCountries";
import { SafeUser } from "@/app/types";
import Image from "next/image";
import FavouriteButton from "../FavouriteButton";

interface ListingHeadProps {
    title: string,
    locationValue: string,
    imageSrc: string,
    id: string,
    currentUser?: SafeUser | null;
}

const ListingHead: React.FC<ListingHeadProps> = ({
    title,
    locationValue,
    imageSrc,
    id,
    currentUser,
}) => {
    const { getByValue } = useCountries();

    const location = getByValue(locationValue);

    return (
        <>
            <div>
                <h1 className="property-title text-3xl font-semibold leading-[1.08] text-slate-900 md:text-4xl">
                    {title}
                </h1>
                <p className="mt-2 text-sm text-slate-600 md:text-base">
                    {[location?.region, location?.label].filter(Boolean).join(', ') || 'Maidenhead, Berkshire'}
                </p>
            </div>
            <div className="relative mt-4 h-[56vh] w-full overflow-hidden rounded-[1.75rem] border border-[#ddd2bf] shadow-[0_20px_40px_-30px_rgba(17,36,46,0.75)]">
                <Image
                    alt={title}
                    src={imageSrc}
                    fill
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