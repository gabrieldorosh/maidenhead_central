'use client';

import { differenceInCalendarDays, format } from 'date-fns';
import { RefObject, useEffect, useState } from 'react';
import { Range } from 'react-date-range';

import { isRealDate } from '@/app/libs/dateRange';
import { ListingDiscount } from '@/app/libs/discounts';
import { formatPounds } from '@/app/libs/money';
import { quoteStay } from '@/app/libs/pricing';

interface PhoneBookingBarProps {
    bookingBox: RefObject<HTMLElement | null>;
    price: number;
    minStay: number;
    dateRange: Range;
    discounts?: ListingDiscount[] | null;
    cleaningFee?: number | null;
    onReserve: () => void;
}

// On phones the calendar is above the description, so guests who read on lose
// it. Once it's off the top of the screen, this keeps the price and the next
// step in reach. It sticks within the page, so it never covers the footer.
const PhoneBookingBar: React.FC<PhoneBookingBarProps> = ({ bookingBox, price, minStay, dateRange, discounts, cleaningFee, onReserve }) => {
    const [show, setShow] = useState(false);

    useEffect(() => {
        const box = bookingBox.current;
        if (!box) return;
        const observer = new IntersectionObserver(([entry]) =>
            setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0));
        observer.observe(box);
        return () => observer.disconnect();
    }, [bookingBox]);

    const { startDate, endDate } = dateRange;
    const nights = isRealDate(startDate) && isRealDate(endDate) ? differenceInCalendarDays(endDate, startDate) : 0;
    const ready = nights >= minStay;
    const total = ready
        ? quoteStay(nights, price, { discounts, cleaningFee, checkIn: format(startDate!, 'yyyy-MM-dd') }).total
        : null;

    const toCalendar = () => bookingBox.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });

    return (
        <div
            data-testid="phone-booking-bar"
            className={`sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-4 border-t border-line bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition duration-200 motion-reduce:transition-none sm:-mx-6 sm:px-6 md:hidden ${show ? '' : 'invisible translate-y-full opacity-0'}`}
        >
            <p className="min-w-0 leading-tight text-slate-600">
                <span className="text-lg font-extrabold text-ink">{formatPounds(total ?? price)}</span>
                {total === null ? ' / night' : ' total'}
                {ready && (
                    <span className="mt-0.5 block text-sm">{format(startDate!, 'd MMM')} to {format(endDate!, 'd MMM')}</span>
                )}
            </p>
            <button
                type="button"
                onClick={ready ? onReserve : toCalendar}
                className="press min-h-[48px] shrink-0 rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep"
            >
                {ready ? 'Reserve' : 'Choose dates'}
            </button>
        </div>
    );
};

export default PhoneBookingBar;
