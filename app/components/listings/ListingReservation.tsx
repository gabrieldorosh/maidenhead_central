'use client';

import { Range } from 'react-date-range';
import { isRealDate, minStayLabel } from "@/app/libs/dateRange";
import Calendar from '../inputs/Calendar';
import Button from '../Button';
import { differenceInCalendarDays } from 'date-fns';

interface ListingReservationProps {
    price: number;
    dateRange: Range;
    totalPrice: number;
    onChangeDate: (value: Range) => void;
    onSubmit: () => void;
    disabled?: boolean;
    disabledDates: Date[];
    minStay?: number;
}

const ListingReservation: React.FC<ListingReservationProps> = ({
    price,
    dateRange,
    totalPrice,
    onChangeDate,
    onSubmit,
    disabled,
    disabledDates,
    minStay = 2, // default minimum stay
}) => {
    const selectedNights = isRealDate(dateRange.startDate) && isRealDate(dateRange.endDate) 
        ? differenceInCalendarDays(dateRange.endDate, dateRange.startDate)
        : 0;

    const meetsMinStay = selectedNights >= minStay;
    const hasSelectedDates = selectedNights > 0;
    const hasValidSelection = hasSelectedDates && meetsMinStay;
    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_48px_-36px_rgba(0,40,110,0.5)]">
            <div className="flex items-baseline gap-1.5 px-5 pb-3 pt-5">
                <span className="text-3xl font-extrabold text-ink">£{price}</span>
                <span className="text-slate-600">a night</span>
                <span className="ml-auto text-sm text-slate-600">{minStayLabel(minStay)}</span>
            </div>
            <div className="border-y border-line">
                <Calendar
                    value={dateRange}
                    disabledDates={disabledDates}
                    onChange={(value) => onChangeDate(value.selection)}
                />
            </div>

            <div className="flex min-h-[74px] items-center px-5 py-3" aria-live="polite">
                {!hasSelectedDates && (
                    <p className="w-full text-center text-sm text-slate-600">
                        {isRealDate(dateRange.startDate) && selectedNights === 0
                            ? 'Now choose your check-out date'
                            : 'Choose your check-in date to see the price'}
                    </p>
                )}

                {hasSelectedDates && !meetsMinStay && (
                    <div className="w-full text-center">
                        <p className="text-sm font-semibold text-ink">
                            This home has a {minStayLabel(minStay)}
                        </p>
                        <p className="text-sm text-slate-600">
                            Choose a later check-out date to continue.
                        </p>
                    </div>
                )}

                {hasValidSelection && (
                    <div className="flex w-full items-center justify-between rounded-xl bg-band px-4 py-3">
                        <span className="text-slate-700">
                            {selectedNights} night{selectedNights === 1 ? '' : 's'} × £{price}
                        </span>
                        <span className="text-xl font-extrabold text-ink">£{totalPrice}</span>
                    </div>
                )}
            </div>

            <div className="px-5 pb-5">
                <Button
                    disabled={disabled || !hasValidSelection}
                    label={hasSelectedDates && !meetsMinStay ? `Choose at least ${minStay} nights` : 'Reserve'}
                    onClick={onSubmit}
                />
                <p className="mt-2 text-center text-sm text-slate-600">You won&apos;t pay anything yet</p>
            </div>
        </div>
    )
}

export default ListingReservation;
