'use client';

import Link from "next/link";

import { SafeUser, SafeListing, SafeReservation } from "@/app/types";
import useCountries from "@/app/hooks/useCountries";
import { useCallback, useMemo } from "react";
import { format} from "date-fns";
import Image from "next/image";
import FavouriteButton from "../FavouriteButton";
import Button from "../Button";
import { isSyncedReservation } from "@/app/libs/reservationSource";

interface ListingCardProps {
    data: SafeListing;
    reservation?: SafeReservation;
    onAction?: (id: string) => void;
    disabled?: boolean;
    actionLabel?: string;
    actionId?: string;
    actionDanger?: boolean;
    currentUser?: SafeUser | null;
}

const ListingCard: React.FC<ListingCardProps> = ({
    data,
    reservation,
    onAction,
    disabled,
    actionLabel,
    actionId = "",
    actionDanger,
    currentUser,
}) => {
    const { getByValue } = useCountries();

    const location = getByValue(data.locationValue);

    const handleCancel = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();

        if (disabled) {
            return;
        }

        onAction?.(actionId);
    }, [onAction, actionId, disabled]);

    const price = useMemo(() => {
        if (reservation) {
            return reservation.totalPrice;
        }

        return data.price;
    }, [reservation, data.price]);

    const reservationDate = useMemo(() => {
        if (!reservation) {
            return null;
        }

        const start = new Date(reservation.startDate);
        const end = new Date(reservation.endDate);

        return `${format(start, 'PP')} - ${format(end, 'PP')}`;
    }, [reservation]);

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
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/5 to-transparent" />
                    <div className="absolute top-3 right-3 z-20">
                        <FavouriteButton
                            listingId={data.id}
                            currentUser={currentUser}
                        />
                    </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4 md:p-5">
                    <p className="eyebrow">{data.category || 'Property'}</p>
                    <h3 className="property-title text-2xl font-semibold leading-tight md:text-[1.75rem]">
                        {data.title}
                    </h3>
                    <div className="text-sm text-slate-600">
                        {[location?.label, location?.region].filter(Boolean).join(', ') || 'Maidenhead, Berkshire'}
                    </div>
                    <div className="text-sm text-slate-500">
                        {reservationDate || 'Available for direct booking'}
                    </div>

                    <div className="mt-1 flex flex-row items-end gap-1 text-slate-800">
                        {!(reservation && isSyncedReservation(reservation)) && (
                            <>
                                <div className="text-xl font-semibold">
                                    £{price}
                                </div>
                                {!reservation && (
                                    <div className="pb-[2px] text-sm text-slate-600">
                                        / night
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>

                {onAction && actionLabel && (
                    <div className="relative z-20 px-4 pb-4 pt-1 md:px-5 md:pb-5">
                        <Button
                            disabled={disabled}
                            small
                            outline={actionDanger}
                            danger={actionDanger}
                            label={actionLabel}
                            onClick={handleCancel}
                        />
                    </div>
                )}
            </div>
        </article>

    )
}

export default ListingCard;