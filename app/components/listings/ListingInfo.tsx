'use client';

import { IconType } from "react-icons";
import { PublicUser } from "@/app/types";

import useCountries from "@/app/hooks/useCountries";

import Avatar from "../Avatar";
import ListingCategory from "./ListingCategory";
import dynamic from "next/dynamic";

const Map = dynamic(() => import("../Map"), { ssr: false });

interface ListingInfoProps {
    user: PublicUser,
    description: string,
    guestCount: number,
    roomCount: number,
    bathroomCount: number,
    category: {
        icon: IconType,
        label: string,
        description: string,
    } | undefined,
    locationValue: string,
}

const ListingInfo: React.FC<ListingInfoProps> = ({
    user,
    description,
    guestCount,
    roomCount,
    bathroomCount,
    category,
    locationValue,
}) => {
    const { getByValue } = useCountries();

    const coordinates = getByValue(locationValue)?.latlng;

    return (
        <div className="col-span-4 flex flex-col gap-5">
            <div className="surface-soft flex flex-row gap-4 p-5">
                <div className="flex items-center justify-center pt-0.5">
                    <Avatar large src={user?.image}/>
                </div>
                <div className="flex flex-col gap-2">
                    <div className="flex flex-row items-center gap-2 text-xl font-semibold text-slate-800">
                        <div>Hosted by {user?.name}</div>
                    </div>
                    <div className="flex flex-row flex-wrap items-center gap-3 text-sm text-slate-600">
                        <div>{guestCount} Guests</div>
                        <div>&#183;</div>
                        <div>{roomCount} Rooms</div>
                        <div>&#183;</div>
                        <div>{bathroomCount} Bathrooms</div>
                    </div>
                </div>
            </div>

            {category && (
                <div className="surface-soft p-5">
                    <ListingCategory
                        icon={category.icon}
                        label={category.label}
                        description={category.description}
                    />
                </div>
            )}

            <div className="surface-soft p-5">
                <p className="eyebrow mb-2">About this home</p>
                <div className="text-base leading-relaxed text-slate-700">
                    {description}
                </div>
            </div>

            <div className="surface-soft overflow-hidden p-2">
                <Map center={coordinates} zoomed />
            </div>
        </div>
    );
}

export default ListingInfo;