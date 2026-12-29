'use client';

import { formatPounds } from '@/app/libs/money';
import Image from "next/image";
import Link from "next/link";
import { differenceInCalendarDays, format } from "date-fns";

import { listingPath } from "@/app/libs/listingAddress";
import { toCalendarDay } from "@/app/libs/stayDates";
import { RESERVATION_KIND_LABEL, reservationKind } from "@/app/libs/reservationSource";
import { SafeReservation } from "@/app/types";
import { plural } from '@/app/libs/plural';

interface StayRowProps {
    reservation: SafeReservation;
    showSource?: boolean;
    actions?: React.ReactNode;
}

export function stayDates(reservation: { startDate: string | Date; endDate: string | Date }) {
    const start = toCalendarDay(reservation.startDate);
    const end = toCalendarDay(reservation.endDate);
    const nights = differenceInCalendarDays(end, start);
    const sameYear = start.getFullYear() === end.getFullYear();
    return {
        start,
        end,
        nights,
        label: `${format(start, sameYear ? 'EEE d MMM' : 'EEE d MMM yyyy')} – ${format(end, 'EEE d MMM yyyy')}`,
    };
}

// One stay as a list row: photo, home, dates and price, with actions on the right
const StayRow: React.FC<StayRowProps> = ({ reservation, showSource, actions }) => {
    const { label, nights } = stayDates(reservation);
    const kind = reservationKind(reservation);
    const synced = kind === 'airbnb';
    const badgeClass = {
        airbnb: 'bg-rose-50 text-rose-800',
        website: 'bg-band text-primary',
        manual: 'bg-emerald-50 text-emerald-800',
        blocked: 'bg-slate-100 text-slate-700',
    }[kind];

    return (
        <li className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
            <Link href={listingPath(reservation.listing)} tabIndex={-1} aria-hidden="true" className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-band sm:w-32">
                <Image src={reservation.listing.imageSrc} alt="" fill sizes="(max-width: 640px) 100vw, 128px" className="object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <Link href={listingPath(reservation.listing)} className="text-lg font-bold text-ink hover:text-primary">
                        {reservation.listing.title}
                    </Link>
                    {showSource && (
                        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${badgeClass}`}>
                            {RESERVATION_KIND_LABEL[kind]}
                        </span>
                    )}
                </div>
                <p className="mt-0.5 text-slate-700">{label}</p>
                <p className="text-sm text-slate-600">
                    {plural(nights, 'night')}
                    {showSource && reservation.guestName && <> · {reservation.guestName}</>}
                    {!synced && kind !== 'blocked' && reservation.totalPrice > 0 && <> · <span className="font-semibold text-ink">{formatPounds(reservation.totalPrice)}</span> total</>}
                </p>
                {showSource && reservation.note && <p className="text-sm text-slate-600">{reservation.note}</p>}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{actions}</div>}
        </li>
    );
};

export default StayRow;
