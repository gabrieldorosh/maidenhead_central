'use client';

import { formatPounds } from '@/app/libs/money';
import { nightlyPriceLabel } from '@/app/libs/pricing';
import Link from "next/link";
import { minStayLabel } from "@/app/libs/dateRange";

import { SafeUser, SafeListing, SafeReservation } from "@/app/types";
import { PROPERTY_AREA } from "@/app/libs/siteLocation";
import { useCallback, useMemo } from "react";
import { format} from "date-fns";
import { toCalendarDay } from "@/app/libs/stayDates";
import Image from "next/image";
import FavouriteButton from "../FavouriteButton";
import { FAVOURITES_ENABLED } from "@/app/libs/features";
import Button from "../Button";
import { isSyncedReservation } from "@/app/libs/reservationSource";
import { currentOffers, discountConditions, discountHeadline, featuredOffer, offerNightlyPrice } from "@/app/libs/discounts";

interface ListingCardProps {
    data: SafeListing;
    reservation?: SafeReservation;
    onAction?: (id: string) => void;
    disabled?: boolean;
    actionLabel?: string;
    actionId?: string;
    actionDanger?: boolean;
    currentUser?: SafeUser | null;
    guests?: number | null; // from a search: show the price for this many guests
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
    guests,
}) => {
    const handleCancel = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();

        if (disabled) {
            return;
        }

        onAction?.(actionId);
    }, [onAction, actionId, disabled]);

    const nightly = nightlyPriceLabel(data, guests);
    const price = reservation ? reservation.totalPrice : nightly.amount;
    const offers = useMemo(() => currentOffers(data.discounts), [data.discounts]);
    const offer = reservation ? null : featuredOffer(offers);
    const offerConditions = offer ? discountConditions(offer) : null;
    const offerPrice = offer ? offerNightlyPrice(nightly.amount, offer, data.minStay) : null;

    const reservationDate = useMemo(() => {
        if (!reservation) {
            return null;
        }

        const start = toCalendarDay(reservation.startDate);
        const end = toCalendarDay(reservation.endDate);

        return `${format(start, 'PP')} - ${format(end, 'PP')}`;
    }, [reservation]);

    const facts = [
        `${data.roomCount} bedroom${data.roomCount === 1 ? '' : 's'}`,
        `${data.guestCount} guests`,
        !reservation && data.minStay ? minStayLabel(data.minStay) : null,
    ].filter(Boolean).join(' · ');

    return (
        <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-32px_rgba(0,40,110,0.45)]">
            <Link
                href={`/listings/${data.id}${guests ? `?guests=${guests}` : ''}`}
                className="absolute inset-0 z-10 rounded-2xl"
                aria-label={`Open ${data.title}`}
            />
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-band">
                <Image
                    fill
                    alt=""
                    src={data.imageSrc}
                    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    className="object-cover transition duration-700 group-hover:scale-[1.03]"
                />
                {data.badge && (
                    <span className="absolute left-3 top-3 inline-flex h-9 max-w-[calc(100%-1.5rem)] items-center gap-1.5 overflow-hidden rounded-lg bg-white/95 px-3 text-sm shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)] font-semibold text-ink">
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary">
                            <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                        </svg>
                        <span className="truncate">{data.badge}</span>
                    </span>
                )}
                {offer && (
                    <span className="absolute bottom-3 left-3 inline-flex h-8 items-center rounded-lg bg-gold px-2.5 text-sm font-extrabold text-ink shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)]">
                        {discountHeadline(offer)}
                    </span>
                )}
                {FAVOURITES_ENABLED && (
                    <div className="absolute right-3 top-3 z-20">
                        <FavouriteButton
                            listingId={data.id}
                            currentUser={currentUser}
                            small
                        />
                    </div>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-1 p-5">
                <h2 className="property-title text-xl font-bold leading-tight text-ink">
                    {data.title}
                </h2>
                <p className="text-sm text-slate-600">
                    {reservationDate || facts}
                </p>
                <p className="text-sm text-slate-600">{data.areaName ?? PROPERTY_AREA}</p>
                {!(reservation && isSyncedReservation(reservation)) && (
                    <p className="mt-2 text-[0.95rem] text-ink">
                        {!reservation && nightly.from && 'from '}
                        {offerPrice ? (
                            <>
                                <span className="sr-only">Was </span>
                                <s className="mr-1.5 text-slate-500">{formatPounds(price)}</s>
                                <span className="sr-only">, now </span>
                                <span className="text-xl font-extrabold text-primary">{formatPounds(offerPrice.amount)}</span>
                            </>
                        ) : (
                            <span className="text-xl font-extrabold text-primary">{formatPounds(price)}</span>
                        )}
                        {reservation ? ' total' : ' / night'}
                        {!reservation && nightly.forGuests && ` for ${nightly.forGuests} guest${nightly.forGuests === 1 ? '' : 's'}`}
                        {offerPrice?.nights && offerPrice.nights > 1 && (
                            <span className="block text-sm text-slate-600">on a {offerPrice.nights}-night stay with the offer</span>
                        )}
                    </p>
                )}
                {offer && (
                    <div className="mt-auto pt-3">
                    <div className="flex items-start gap-2.5 rounded-xl bg-band px-3 py-2.5">
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary">
                            <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                        </svg>
                        <p className="text-sm leading-snug text-slate-700">
                            <span className="font-bold text-ink">{offer.label}</span>
                            {offerConditions && <span className="block">{offerConditions}</span>}
                            {offers.length > 1 && <span className="mt-0.5 block font-semibold text-primary">+{offers.length - 1} more offer{offers.length > 2 ? 's' : ''}</span>}
                        </p>
                    </div>
                    </div>
                )}
            </div>
            {onAction && actionLabel && (
                <div className="relative z-20 px-5 pb-5">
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
        </article>
    )
}

export default ListingCard;
