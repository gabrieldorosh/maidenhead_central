'use client';

import { formatPounds } from '@/app/libs/money';
import { listingPath } from '@/app/libs/listingAddress';
import { cardPrice, stayQuery } from '@/app/libs/pricing';
import Link from "next/link";
import { PiMapPinBold } from "react-icons/pi";
import IconFacts, { homeFacts } from "../IconFacts";

import { SafeUser, SafeListing, SafeReservation } from "@/app/types";
import { PROPERTY_AREA } from "@/app/libs/siteLocation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { format} from "date-fns";
import { toCalendarDay } from "@/app/libs/stayDates";
import Image from "next/image";
import FavouriteButton from "../FavouriteButton";
import { BADGES_ENABLED, FAVOURITES_ENABLED } from "@/app/libs/features";
import Button from "../Button";
import { isSyncedReservation } from "@/app/libs/reservationSource";
import { currentOffers, discountConditions, discountHeadline, offersByName } from "@/app/libs/discounts";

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
    startDate?: string | null; // from a search: show the total for these dates
    endDate?: string | null;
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
    startDate,
    endDate,
}) => {
    const handleCancel = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();

        if (disabled) {
            return;
        }

        onAction?.(actionId);
    }, [onAction, actionId, disabled]);

    const stay = cardPrice(data, { guests, startDate, endDate });
    // Searched stay is shorter than this home allows: still shown, but greyed
    // out with the minimum instead of a price
    const tooShort = !reservation && stay.tooShort;
    const price = reservation ? reservation.totalPrice : stay.total;
    const wasPrice = reservation ? null : stay.was;
    const offers = useMemo(() => currentOffers(data.discounts), [data.discounts]);
    // The offer in the price gets the label on the photo, and its check-in dates below.
    // Until dates are chosen the home's other offers are named too; after that only the
    // one those dates get, so a card never promises more.
    const appliedOffer = reservation ? null : offers.find((o) => o.id === stay.offerId) ?? null;
    const appliedDates = appliedOffer && !(appliedOffer.onNights && stay.datesSearched) ? discountConditions({ ...appliedOffer, minNights: null }) : null;
    const otherOffers = reservation || stay.datesSearched ? [] : offersByName(offers.filter((o) => o.label !== appliedOffer?.label));
    // An offer for certain nights may cover only part of the stay, so say what it saves
    const appliedHeadline = appliedOffer?.onNights && stay.was ? `£${Math.floor(stay.was - stay.total)} off` : appliedOffer && discountHeadline(appliedOffer);

    const [wanted, setWanted] = useState(false);
    useEffect(() => {
        const timer = window.setTimeout(() => setWanted(true), 1500);
        return () => window.clearTimeout(timer);
    }, []);

    const reservationDate = useMemo(() => {
        if (!reservation) {
            return null;
        }

        const start = toCalendarDay(reservation.startDate);
        const end = toCalendarDay(reservation.endDate);

        return `${format(start, 'PP')} - ${format(end, 'PP')}`;
    }, [reservation]);

    return (
        <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:shadow-[0_24px_48px_-32px_rgba(0,40,110,0.45)]">
            <Link
                href={`${listingPath(data)}${stayQuery({ guests, startDate, endDate })}`}
                className="focus-inside absolute inset-0 z-10 rounded-2xl"
                aria-label={`Open ${data.title}`}
                // Fetched once the page has settled, or sooner for a card someone points at
                // or touches, so it's there by the click
                prefetch={wanted ? true : null}
                onMouseEnter={() => setWanted(true)}
                onTouchStart={() => setWanted(true)}
            />
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-band">
                <Image
                    fill
                    alt=""
                    src={data.imageSrc}
                    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    className={`object-cover transition duration-700 group-hover:scale-[1.03] ${tooShort ? 'opacity-60 grayscale' : ''}`}
                />
                {BADGES_ENABLED && data.badge && (
                    <span className="absolute left-3 top-3 inline-flex h-9 max-w-[calc(100%-1.5rem)] items-center gap-1.5 overflow-hidden rounded-lg bg-white/95 px-3 text-sm shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)] font-semibold text-ink">
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary">
                            <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                        </svg>
                        <span className="truncate">{data.badge}</span>
                    </span>
                )}
                {tooShort && (
                    <span className="absolute bottom-3 left-3 inline-flex h-8 items-center rounded-lg bg-white/95 px-2.5 text-sm font-bold text-ink shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)]">
                        Not available for {stay.nights} night{stay.nights === 1 ? '' : 's'}
                    </span>
                )}
                {appliedOffer && !tooShort && (
                    <span className="absolute bottom-3 left-3 inline-flex h-8 items-center rounded-lg bg-gold px-2.5 text-sm font-extrabold text-ink shadow-[0_6px_16px_-8px_rgba(0,30,80,0.5)]">
                        {appliedHeadline}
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
                {reservationDate
                    ? <p className="text-sm text-slate-600">{reservationDate}</p>
                    : <IconFacts facts={homeFacts(data)} className="text-sm text-slate-700" />}
                <p className="flex items-center gap-1 text-sm text-slate-600">
                    <PiMapPinBold aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                    {data.areaName ?? PROPERTY_AREA}
                </p>
                {tooShort ? (
                    <p className="mt-2 text-[0.95rem] text-slate-600">
                        Choose at least <span className="font-bold text-ink">{stay.minStay} nights</span> to book this home.
                    </p>
                ) : !(reservation && isSyncedReservation(reservation)) && (
                    <p className="mt-2 text-[0.95rem] text-ink">
                        {!reservation && stay.from && 'from '}
                        {wasPrice ? (
                            <>
                                <span className="sr-only">Was </span>
                                <s className="mr-1.5 text-slate-500">{formatPounds(wasPrice)}</s>
                                <span className="sr-only">, now </span>
                            </>
                        ) : null}
                        <span className="text-xl font-extrabold text-primary">{formatPounds(price)}</span>
                        {reservation
                            ? ' total'
                            : ` for ${stay.nights} night${stay.nights === 1 ? '' : 's'}${stay.forGuests ? `, ${stay.forGuests} guest${stay.forGuests === 1 ? '' : 's'}` : ''}`}
                    </p>
                )}
                {(appliedOffer || otherOffers.length > 0) && !tooShort && (
                    <div className="mt-auto pt-3">
                    <div className="flex items-start gap-2.5 rounded-xl bg-band px-3 py-2.5">
                        <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary">
                            <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
                        </svg>
                        <p className="text-sm leading-snug text-slate-700">
                            {appliedOffer && <span className="block font-bold text-ink">{appliedOffer.label}</span>}
                            {appliedDates && <span className="block">{appliedDates}</span>}
                            {otherOffers.map((other) => (
                                <span key={other.id} className="mt-0.5 block first:mt-0">
                                    <span className="font-bold text-ink">{other.label}</span> · {other.headline}
                                </span>
                            ))}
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
