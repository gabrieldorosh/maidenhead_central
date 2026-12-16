'use client';

import useCountries from '@/app/hooks/useCountries';
import useSearchModal from '@/app/hooks/useSearchModal';
import { differenceInDays } from 'date-fns';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';
import { BiSearch } from 'react-icons/bi';

const Search = () => {
    const searchModal = useSearchModal();
    const params = useSearchParams();
    const { getByValue } = useCountries();
    
    const locationValue = params?.get('locationValue');
    const startDate = params?.get('startDate');
    const endDate = params?.get('endDate');
    const guestCount = params?.get('guestCount');

    const locationLabel = useMemo(() => {
        if (locationValue) {
            return getByValue(locationValue as string)?.label;
        }

        return 'Maidenhead';
    }, [getByValue, locationValue]);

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
            aria-label={`Search: ${locationLabel}, ${durationLabel}, ${guestLabel}`}
            className="
                block
                text-left
                border
                border-[#dbcdb8]
                w-full
                md:w-auto
                py-1.5
                px-2
                rounded-full
                bg-white/90
                shadow-[0_10px_22px_-16px_rgba(17,36,46,0.65)]
                hover:shadow-[0_14px_28px_-18px_rgba(17,36,46,0.75)]
                transition-all
                cursor-pointer
            "
        >
            <div
                className="
                    flex
                    flex-row
                    items-center
                    justify-between
                "
            >
                <div
                    className="
                        text-sm
                        font-semibold
                        px-4
                        text-slate-700
                    "
                >
                    {locationLabel}
                </div>
                <div
                    className="
                        hidden
                        sm:block
                        text-sm
                        font-medium
                        px-4
                        border-x
                        border-[#e5d8c6]
                        flex-1
                        text-center
                        text-slate-600
                    "
                >
                    {durationLabel}
                </div>
                <div
                    className="
                        text-sm
                        pl-4
                        pr-2
                        text-slate-600
                        flex
                        flex-row
                        items-center
                        gap-3
                    "
                >
                    <div
                        className="
                            hidden
                            sm:block
                        "
                    >
                        {guestLabel}
                    </div>
                    <div
                        className="
                            p-2
                            bg-primary
                            rounded-full
                            text-white
                            shadow-sm
                        "
                    >
                        <BiSearch size={18}/>
                    </div>
                </div>
            </div>
        </button>
    )
}

export default Search