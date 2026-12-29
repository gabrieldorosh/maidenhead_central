'use client';

import { formatPounds } from '@/app/libs/money';
import { Range } from 'react-date-range';
import { CHECK_IN_PASSED, isRealDate, minStayLabel } from "@/app/libs/dateRange";
import Calendar from '../inputs/Calendar';
import Button from '../Button';
import { differenceInCalendarDays, format } from 'date-fns';
import { ListingDiscount } from '@/app/libs/discounts';
import GuestSelect from './GuestSelect';
import { DIRECT_BOOKING_DISCOUNT_PERCENT, quoteStay } from '@/app/libs/pricing';

interface ListingReservationProps {
    price: number;
    dateRange: Range;
    onChangeDate: (value: Range) => void;
    datesPassed?: boolean; // the check-in chosen earlier has gone by
    onSubmit: () => void;
    disabled?: boolean;
    bookedDates: Date[];
    tooShortDates: Date[]; // free, but in a gap shorter than the minimum stay
    minStay?: number;
    discounts?: ListingDiscount[] | null; // host offers
    cleaningFee?: number | null;
    guests: number | null; // null until the guest says how many are coming
    maxGuests: number;
    onChangeGuests: (guests: number | null) => void;
    priceForGuests?: number | null; // price shown is for this many guests
    guestsNote?: string | null; // e.g. "for up to 6 guests"
}

const ListingReservation: React.FC<ListingReservationProps> = ({
    price,
    dateRange,
    onChangeDate,
    datesPassed,
    onSubmit,
    disabled,
    bookedDates,
    tooShortDates,
    minStay = 2, // default minimum stay
    guestsNote,
    guests,
    maxGuests,
    onChangeGuests,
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
    // Who the nightly price covers: the searched party, or the guests included
    const forGuests = priceForGuests
        ? `${priceForGuests} guest${priceForGuests === 1 ? '' : 's'}`
        : guestsNote?.replace(/^for /, '') ?? null;
    return (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_48px_-36px_rgba(0,40,110,0.5)]">
            <div className="px-5 pb-4 pt-5">
                <p className="whitespace-nowrap text-slate-600">
                    <span className="text-3xl font-extrabold text-ink">{formatPounds(price)}</span> / night
                </p>
                <p className="mt-0.5 text-sm text-slate-600">
                    {[forGuests ? `For ${forGuests}` : null, minStayLabel(minStay)].filter(Boolean).join(' · ')}
                </p>
            </div>
            <div className="border-y border-line">
                <Calendar
                    value={dateRange}
                    bookedDates={bookedDates}
                    tooShortDates={tooShortDates}
                    onChange={(value) => onChangeDate(value.selection)}
                />
            </div>

            <GuestSelect value={guests} max={maxGuests} onChange={onChangeGuests} />

            <div className="flex min-h-[74px] items-center px-5 py-3" aria-live="polite">
                {datesPassed && (
                    <p className="w-full text-center text-sm font-semibold text-ink">{CHECK_IN_PASSED}</p>
                )}

                {!datesPassed && !hasSelectedDates && (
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

                {/* The price can depend on the party size, so no total until it's known */}
                {hasValidSelection && !guests && (
                    <p className="w-full text-center text-sm text-slate-600">Choose how many guests to see the total</p>
                )}

                {hasValidSelection && guests && (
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
                        {quote.cleaningFee > 0 && (
                            <div className="flex justify-between py-0.5">
                                <dt className="text-slate-700">Cleaning fee</dt>
                                <dd className="text-slate-700">{formatPounds(quote.cleaningFee)}</dd>
                            </div>
                        )}
                        {quote.discount > 0 && (
                            <div className="flex justify-between py-0.5">
                                <dt className="text-slate-700">{DIRECT_BOOKING_DISCOUNT_PERCENT}% direct booking discount</dt>
                                <dd className="font-semibold text-emerald-700">−{formatPounds(quote.discount)}</dd>
                            </div>
                        )}
                        <div className="mt-1 flex items-baseline justify-between border-t border-line pt-2">
                            <dt className="font-bold text-ink">Total</dt>
                            <dd className="text-xl font-extrabold text-ink" data-testid="stay-total">{formatPounds(quote.total)}</dd>
                        </div>
                    </dl>
                )}
            </div>

            <div className="px-5 pb-5">
                <Button
                    disabled={disabled || !hasValidSelection || !guests}
                    label={hasSelectedDates && !meetsMinStay ? `Choose at least ${minStay} nights` : 'Reserve'}
                    onClick={onSubmit}
                />
                <p className="mt-2 text-center text-sm text-slate-600">
                    You won&apos;t pay anything yet.
                </p>
            </div>
        </div>
    )
}

export default ListingReservation;
