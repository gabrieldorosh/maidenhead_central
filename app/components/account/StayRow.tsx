'use client';

import Image from "next/image";
import Link from "next/link";
import { differenceInCalendarDays, format } from "date-fns";

import { toCalendarDay } from "@/app/libs/stayDates";
import { isSyncedReservation } from "@/app/libs/reservationSource";
import { SafeReservation } from "@/app/types";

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
    const synced = isSyncedReservation(reservation);

    return (
        <li className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center">
            <Link href={`/listings/${reservation.listing.id}`} className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-band sm:w-32">
                <Image src={reservation.listing.imageSrc} alt="" fill sizes="(max-width: 640px) 100vw, 128px" className="object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/listings/${reservation.listing.id}`} className="text-lg font-bold text-ink hover:text-primary">
                        {reservation.listing.title}
                    </Link>
                    {showSource && (
                        <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${synced ? 'bg-rose-50 text-rose-800' : 'bg-band text-primary'}`}>
                            {synced ? 'Airbnb' : 'Website'}
                        </span>
                    )}
                </div>
                <p className="mt-0.5 text-slate-700">{label}</p>
                <p className="text-sm text-slate-600">
                    {nights} night{nights === 1 ? '' : 's'}
                    {!synced && <> · <span className="font-semibold text-ink">£{reservation.totalPrice}</span> total</>}
                </p>
            </div>
            {actions && <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">{actions}</div>}
        </li>
    );
};

export default StayRow;
