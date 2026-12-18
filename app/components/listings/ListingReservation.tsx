'use client';

import { formatPounds } from '@/app/libs/money';
import { Range } from 'react-date-range';
import { isRealDate, minStayLabel } from "@/app/libs/dateRange";
import Calendar from '../inputs/Calendar';
import Button from '../Button';
import { differenceInCalendarDays, format } from 'date-fns';
import { ListingDiscount } from '@/app/libs/discounts';
import { DIRECT_BOOKING_DISCOUNT_PERCENT, quoteStay } from '@/app/libs/pricing';

interface ListingReservationProps {
    price: number;
    dateRange: Range;
    onChangeDate: (value: Range) => void;
    onSubmit: () => void;
    disabled?: boolean;
    disabledDates: Date[];
    minStay?: number;
    discounts?: ListingDiscount[] | null; // host offers
    cleaningFee?: number | null;
    priceFrom?: boolean; // price depends on guests and none were searched for
    priceForGuests?: number | null; // price shown is for this many guests
    extraGuestNote?: string | null; // e.g. "Price for up to 6 guests, then £30 / night per extra guest"
}

const ListingReservation: React.FC<ListingReservationProps> = ({
    price,
    dateRange,
    onChangeDate,
    onSubmit,
    disabled,
    disabledDates,
    minStay = 2, // default minimum stay
    extraGuestNote,
    priceFrom,
    priceForGuests,
    discounts,
    cleaningFee,
}) => {
    const selectedNights = isRealDate(dateRange.startDate) && isRealDate(dateRange.endDate) 
        ? differenceInCalendarDays(dateRange.endDate, dateRange.startDate)
        : 0;

    const meetsMinStay = selectedNights >= minStay;
    const hasSelectedDates = selectedNights > 0;
    const hasValidSelection = hasSelectedDates && meetsMinStay;
    const quote = quoteStay(selectedNights, price, {
        discounts,
        checkIn: isRealDate(dateRange.startDate) ? format(dateRange.startDate, 'yyyy-MM-dd') : null,
        cleaningFee,
    });
    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_48px_-36px_rgba(0,40,110,0.5)]">
            <div className="flex items-baseline gap-1.5 px-5 pb-3 pt-5">
                {priceFrom && <span className="text-slate-600">from</span>}
                <span className="text-3xl font-extrabold text-ink">{formatPounds(price)}</span>
                <span className="text-slate-600">/ night{priceForGuests ? ` for ${priceForGuests} guest${priceForGuests === 1 ? '' : 's'}` : ''}</span>
                <span className="ml-auto text-sm text-slate-600">{minStayLabel(minStay)}</span>
            </div>
            {extraGuestNote && <p className="-mt-1 px-5 pb-3 text-sm text-slate-600">{extraGuestNote}</p>}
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
                    <dl className="w-full rounded-xl bg-band px-4 py-3 text-sm">
                        <div className="flex justify-between py-0.5">
                            <dt className="text-slate-700">
                                {selectedNights} night{selectedNights === 1 ? '' : 's'} × {formatPounds(price)}
                            </dt>
                            <dd className="text-slate-700">{formatPounds(quote.subtotal)}</dd>
                        </div>
                        {quote.offers.map((offer) => (
                            <div key={offer.id} className="flex justify-between py-0.5">
                                <dt className="text-slate-700">{offer.label}</dt>
                                <dd className="font-semibold text-emerald-700">−{formatPounds(offer.amount)}</dd>
                            </div>
                        ))}
                        {quote.discount > 0 && (
                            <div className="flex justify-between py-0.5">
                                <dt className="text-slate-700">{DIRECT_BOOKING_DISCOUNT_PERCENT}% direct booking discount</dt>
                                <dd className="font-semibold text-emerald-700">−{formatPounds(quote.discount)}</dd>
                            </div>
                        )}
                        {quote.cleaningFee > 0 && (
                            <div className="flex justify-between py-0.5">
                                <dt className="text-slate-700">Cleaning fee</dt>
                                <dd className="text-slate-700">{formatPounds(quote.cleaningFee)}</dd>
                            </div>
                        )}
                        <div className="mt-1 flex items-baseline justify-between border-t border-line pt-2">
                            <dt className="font-bold text-ink">{priceFrom ? 'Total, before extra guests' : 'Total'}</dt>
                            <dd className="text-xl font-extrabold text-ink" data-testid="stay-total">{formatPounds(quote.total)}</dd>
                        </div>
                    </dl>
                )}
            </div>

            <div className="px-5 pb-5">
                <Button
                    disabled={disabled || !hasValidSelection}
                    label={hasSelectedDates && !meetsMinStay ? `Choose at least ${minStay} nights` : 'Reserve'}
                    onClick={onSubmit}
                />
                <p className="mt-2 text-center text-sm text-slate-600">
                    You won&apos;t pay anything yet. {DIRECT_BOOKING_DISCOUNT_PERCENT}% off for booking direct.
                </p>
            </div>
        </div>
    )
}

export default ListingReservation;
