'use client';

import { useRouter } from "next/navigation";
import Link from "next/link";
import { SafeListing } from "@/app/types";
import useCountries from "@/app/hooks/useCountries";
import { useCallback } from "react";
import Image from "next/image";
import Button from "../Button";
import { LISTING_VISIBILITY_LABELS, visibilityOf } from "@/app/libs/listingVisibility";

interface ManageListingCardProps {
    data: SafeListing;
    onDelete?: (id: string) => void;
    disabled?: boolean;
}

const ManageListingCard: React.FC<ManageListingCardProps> = ({
    data,
    onDelete,
    disabled,
}) => {
    const router = useRouter();
    const { getByValue } = useCountries();

    const location = getByValue(data.locationValue);

    const handleManage = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        router.push(`/listings/${data.id}/manage`);
    }, [router, data.id]);

    const handleDelete = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (disabled) return;
        onDelete?.(data.id);
    }, [onDelete, data.id, disabled]);

    return (
        <article className="col-span-1 group">
            <div className="surface-card relative flex h-full cursor-pointer flex-col overflow-hidden transition-all duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_24px_42px_-30px_rgba(17,36,46,0.8)]">
                <Link
                    href={`/listings/${data.id}`}
                    className="absolute inset-0 z-10 rounded-3xl"
                    aria-label={`Open ${data.title}`}
                />

                <div
                    className="
                        aspect-[4/3]
                        w-full
                        relative
                        overflow-hidden
                    "
                >
                    <Image
                        fill
                        alt="listing"
                        src={data.imageSrc}
                        className="
                            object-cover
                            h-full
                            w-full
                            group-hover:scale-105
                            transition duration-700
                        "
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
                </div>
                
                <div className="flex flex-1 flex-col gap-2 p-4 md:p-5">
                    <p className="eyebrow">Managed home</p>
                    <h3 className="property-title text-2xl font-semibold leading-tight md:text-[1.7rem]">
                        {data.title}
                    </h3>
                    <div className="text-sm text-slate-600">
                        {[location?.label, location?.region].filter(Boolean).join(', ')}
                    </div>

                    <div className="text-sm text-slate-500">
                        {data.category}
                    </div>

                    <div className="flex flex-row items-end gap-1 text-slate-800">
                        <div className="text-xl font-semibold">£{data.price}</div>
                        <div className="pb-[2px] text-sm text-slate-600">/ night</div>
                    </div>

                    {data.icsUrl ? (
                        <div className="w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                            Calendar sync enabled
                        </div>
                    ) : (
                        <div className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700">
                            Calendar sync disabled
                        </div>
                    )}

                    {visibilityOf(data) !== 'published' && (
                        <div className="w-fit rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                            {LISTING_VISIBILITY_LABELS[visibilityOf(data)]}: not shown on the website
                        </div>
                    )}
                </div>

                <div className="relative z-20 flex flex-col gap-2 px-4 pb-4 pt-1 md:px-5 md:pb-5">
                    <Button 
                        small
                        label="Manage Listing"
                        onClick={handleManage}
                        outline
                    />
                    <Button 
                        small
                        label={disabled ? "Deleting..." : "Delete Listing"}
                        onClick={handleDelete}
                        outline
                        danger
                        disabled={disabled}
                    />
                </div>
            </div>
        </article>
    );
};

export default ManageListingCard;
