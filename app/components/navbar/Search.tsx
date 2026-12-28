'use client';

import useSearchModal from '@/app/hooks/useSearchModal';
import { differenceInDays, format, isSameMonth } from 'date-fns';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { BiSearch } from 'react-icons/bi';

import { PROPERTY_TOWN } from '@/app/libs/siteLocation';

const Search = () => {
    const searchModal = useSearchModal();
    const params = useSearchParams();

    const startDate = params?.get('startDate');
    const endDate = params?.get('endDate');
    const guestCount = params?.get('guestCount') ?? params?.get('guests');

    const locationLabel = PROPERTY_TOWN;

    const durationLabel = useMemo(() => {
        if (startDate && endDate) {
            const start = new Date(startDate as string);
            const end = new Date(endDate as string);

            let diff = differenceInDays(end, start);

            if (diff === 0) {
                diff = 1;
            }

            return `${diff} night${diff > 1 ? 's' : ''}`;
        }

        return 'Select dates';
    }, [startDate, endDate]);

    // Phones have room for one label: the search itself, once there is one
    const phoneLabel = useMemo(() => {
        const [start, end] = [startDate, endDate].map((day) => (day ? new Date(day) : null));
        if (!start || !end || isNaN(start.getTime()) || isNaN(end.getTime())) return locationLabel;
        const from = format(start, isSameMonth(start, end) ? 'd' : 'd MMM');
        return [`${from} to ${format(end, 'd MMM')}`, guestCount].filter(Boolean).join(' · ') + (guestCount ? ` guest${guestCount === '1' ? '' : 's'}` : '');
    }, [startDate, endDate, guestCount, locationLabel]);

    const guestLabel = useMemo(() => {
        if (guestCount) {
            const count = parseInt(guestCount as string);
            return `${count} guest${count > 1 ? 's' : ''}`;
        }

        return 'Guests';
    }, [guestCount]);
    
    return (
        <button
            type="button"
            onClick={searchModal.onOpen}
            className="
                group
                flex
                min-h-[44px]
                items-center
                gap-3
                rounded-xl
                border
                border-line
                bg-white
                py-1.5
                pl-4
                pr-1.5
                text-left
                text-sm
                transition
                hover:border-primary/40
            "
        >
            <span className="truncate font-semibold text-ink sm:hidden">{phoneLabel}</span>
            <span className="hidden font-semibold text-ink sm:block">{locationLabel}</span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-line sm:block" />
            <span className="hidden text-slate-600 sm:block">{durationLabel}</span>
            <span aria-hidden="true" className="hidden h-4 w-px bg-line sm:block" />
            <span className="hidden text-slate-600 sm:block">{guestLabel}</span>
            <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-semibold text-white transition-transform group-active:scale-[0.96] motion-reduce:transform-none">
                <BiSearch size={16} aria-hidden="true" />
                {/* Dates and guests are hidden on small screens; keep them in the button's name */}
                <span className="sr-only sm:hidden">{durationLabel}, {guestLabel}, </span>
                Search
            </span>
        </button>
    )
}

export default Search;
