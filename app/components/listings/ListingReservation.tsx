'use client';

import { Range } from 'react-date-range';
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
    const selectedNights = dateRange.startDate && dateRange.endDate 
        ? differenceInCalendarDays(dateRange.endDate, dateRange.startDate)
        : 0;

    const meetsMinStay = selectedNights >= minStay;
    const hasSelectedDates = dateRange.startDate && dateRange.endDate && selectedNights > 0;
    const hasValidSelection = hasSelectedDates && meetsMinStay;
    return (
        <div className="surface-card overflow-hidden">
            <div className='flex flex-row items-center gap-1 px-5 py-4'>
                <div className='section-title text-3xl font-semibold'>
                    £ {price}
                </div>
                <div className='text-sm text-slate-600'>
                    / night
                </div>
            </div>
            <hr className="border-[#e3e8f1]" />
            <Calendar
                value={dateRange}
                disabledDates={disabledDates}
                onChange={(value) => onChangeDate(value.selection)}
            />
            <hr className="border-[#e3e8f1]" />

            <div className="flex min-h-[74px] items-center justify-center py-2">
                {/* Date selection validation */}
                {(dateRange.startDate && dateRange.endDate && selectedNights === 0) && (
                    <div className="px-4 text-center">
                        <p className="text-xs text-slate-500">
                            Please select a check-out date to see the total price
                        </p>
                    </div>
                )}
                
                {/* Minimum stay validation */}
                {hasSelectedDates && !meetsMinStay && (
                    <div className="px-4 text-center">
                        <p className="mb-1 text-xs text-slate-600">
                            Minimum <span className='font-bold'>{minStay} {minStay === 1 ? 'night' : 'nights'}</span> required
                        </p>
                        <p className="text-xs text-slate-500">
                            Email host with your requested dates for shorter stays
                        </p>
                    </div>
                )}

                {/* Total price */}
                {hasSelectedDates && hasValidSelection && (
                    <div className='w-full px-4'>
                        <div className='flex w-full flex-row items-center justify-between rounded-xl bg-[#f3f7fd] px-4 py-3 text-lg font-semibold text-slate-800'>
                            <div className="section-title text-2xl font-semibold">
                                Total
                            </div>
                            <div>
                                £ {totalPrice}
                            </div>
                        </div>
                    </div>
                )}
            </div>
            
            <div className='px-4 pb-4'>
                <Button
                    disabled={disabled || !hasSelectedDates}
                    label={hasSelectedDates && !meetsMinStay ? 'Contact Host for Booking' : 'Reserve'}
                    onClick={onSubmit}
                />
            </div>
        </div>
    )
}

export default ListingReservation;