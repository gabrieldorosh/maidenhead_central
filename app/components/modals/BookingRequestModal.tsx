'use client';

import RollingAmount from '@/app/components/RollingAmount';
import { formatPounds } from '@/app/libs/money';
import { DIRECT_BOOKING_DISCOUNT_PERCENT, nightlyPriceFor, quoteStay } from '@/app/libs/pricing';
import { ListingDiscount } from '@/app/libs/discounts';
import { CANCELLATION_POLICY_SHORT } from '@/app/libs/cancellation';
import { sofaBedGuests } from '@/app/libs/homeRooms';
import { ListingExtra, chooseExtras, extraPriceLabel } from '@/app/libs/extras';
import { useState, useCallback, useEffect } from 'react';
import { FieldValues, SubmitHandler, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import axios from 'axios';
import { countStep } from '@/app/libs/visitCounting';
import { format } from 'date-fns';
import { isRealDate } from '@/app/libs/dateRange';

import Modal from './Modal';
import { emailRules, phoneRules } from '@/app/libs/formRules';
import Input from '../inputs/Input';
import Counter from '../inputs/Counter';
import { Range } from 'react-date-range';
import { differenceInCalendarDays } from 'date-fns';

interface BookingRequestModalProps {
    isOpen: boolean;
    onClose: () => void;
    listing: {
        id: string;
        title: string;
        price: number;
        guestCount: number;
        madeUpBeds?: number | null;
        minStay?: number;
        includedGuests?: number | null;
        extraGuestFee?: number | null;
        discounts?: ListingDiscount[] | null;
        cleaningFee?: number | null;
        extras?: ListingExtra[] | null;
    };
    dateRange: Range;
    datesPassed?: boolean; // check-in has gone by while the page was open
    replyTime: string;
    guestCount: number; // chosen in the booking box, and can be changed here
    onChangeGuestCount: (guests: number) => void;
}

const BookingRequestModal: React.FC<BookingRequestModalProps> = ({
    isOpen,
    onClose,
    listing,
    dateRange,
    datesPassed,
    replyTime,
    guestCount,
    onChangeGuestCount,
}) => {
    const [isLoading, setIsLoading] = useState(false);
    const [extraIds, setExtraIds] = useState<string[]>([]);
    const toggleExtra = (id: string) =>
        setExtraIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

    const {
        register,
        handleSubmit,
        reset,
        formState: {
            errors,
        }
    } = useForm<FieldValues>({
        defaultValues: {
            name: '',
            email: '',
            phone: '',
            message: '',
            acceptedTerms: false
        }
    });

    const [sentTo, setSentTo] = useState<string | null>(null);

    // Go back to the calendar, which says why. No reset, so what the guest has
    // typed is still there when they reserve again.
    useEffect(() => {
        if (isOpen && datesPassed && !isLoading && !sentTo) {
            onClose();
        }
    }, [isOpen, datesPassed, isLoading, sentTo, onClose]);

    const onSubmit: SubmitHandler<FieldValues> = async (data) => {
        if (!isRealDate(dateRange.startDate) || !isRealDate(dateRange.endDate)) {
            toast.error('Choose your check-in and check-out dates first.');
            return;
        }

        setIsLoading(true);

        try {
            await axios.post('/api/booking-request', {
                listingId: listing.id,
                // Send calendar dates, not local-midnight timestamps, so the server
                // stores the day the guest picked whatever their time zone
                startDate: format(dateRange.startDate, 'yyyy-MM-dd'),
                endDate: format(dateRange.endDate, 'yyyy-MM-dd'),
                totalPrice,
                guestInfo: {
                    name: data.name,
                    email: data.email,
                    phone: data.phone,
                    guestCount: guestCount.toString()
                },
                message: data.message || undefined,
                extraIds,
                acceptedTerms: data.acceptedTerms === true
            });

            setSentTo(data.email);
            countStep('sent', listing.id);
            reset();
        } catch (error: any) {
            console.error('Booking request error:', error);
            toast.error(error.response?.data?.error || "We couldn't send your request. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleClose = useCallback(() => {
        if (!isLoading) {
            reset();
            setSentTo(null);
            onClose();
        }
    }, [isLoading, reset, onClose]);

    const checkInDate = isRealDate(dateRange.startDate) ? format(dateRange.startDate, 'EEE d MMM yyyy') : '';
    const checkOutDate = isRealDate(dateRange.endDate) ? format(dateRange.endDate, 'EEE d MMM yyyy') : '';
    const nights = isRealDate(dateRange.startDate) && isRealDate(dateRange.endDate)
        ? differenceInCalendarDays(dateRange.endDate, dateRange.startDate)
        : 0;
    // The price can depend on the party size (#89); the server works it out again
    const nightly = nightlyPriceFor(listing, guestCount);
    const quote = quoteStay(nights, nightly.nightlyPrice, {
        discounts: listing.discounts,
        checkIn: isRealDate(dateRange.startDate) ? format(dateRange.startDate, 'yyyy-MM-dd') : null,
        cleaningFee: listing.cleaningFee,
        extras: chooseExtras(listing.extras, extraIds, nights),
    });
    const totalPrice = quote.total;

    const summary = (
        <div className="rounded-2xl border border-line bg-band p-4 text-sm">
            <p className="mb-2 font-bold text-ink">{listing.title}</p>
            <dl>
            {[
                ['Check-in', checkInDate],
                ['Check-out', checkOutDate],
                ['Nights', `${nights} ${nights === 1 ? 'night' : 'nights'}`],
                ['Guests', `${guestCount} ${guestCount === 1 ? 'guest' : 'guests'}`],
            ].map(([label, value]) => (
                <div key={label} className="flex justify-between py-1">
                    <dt className="text-neutral-600">{label}</dt>
                    <dd className="font-semibold text-ink">{value}</dd>
                </div>
            ))}
            {quote.discount > 0 && (
                <>
                    <div className="mt-2 flex justify-between border-t border-line pt-3">
                        <dt className="text-neutral-600">{nights} × {formatPounds(nightly.nightlyPrice)}</dt>
                        <dd className="font-semibold text-ink">{formatPounds(quote.subtotal)}</dd>
                    </div>
                    {quote.offers.map((offer) => (
                        <div key={offer.id} className="flex justify-between py-1">
                            <dt className="text-neutral-600">{offer.label}</dt>
                            <dd className="font-semibold text-emerald-700">−{formatPounds(offer.amount)}</dd>
                        </div>
                    ))}
                    {quote.cleaningFee > 0 && (
                        <div className="flex justify-between py-1">
                            <dt className="text-neutral-600">Cleaning fee</dt>
                            <dd className="font-semibold text-ink">{formatPounds(quote.cleaningFee)}</dd>
                        </div>
                    )}
                    <div className="flex justify-between py-1">
                        <dt className="text-neutral-600">{DIRECT_BOOKING_DISCOUNT_PERCENT}% direct booking discount</dt>
                        <dd className="font-semibold text-emerald-700">−{formatPounds(quote.discount)}</dd>
                    </div>
                </>
            )}
            {quote.extras.map((extra) => (
                <div key={extra.id} className="flex justify-between py-1">
                    <dt className="text-neutral-600">{extra.name}</dt>
                    <dd className="font-semibold text-ink">{formatPounds(extra.amount)}</dd>
                </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-line pt-3 text-base">
                <dt className="font-bold text-ink">Total</dt>
                <dd className="font-extrabold text-ink" data-testid="request-total"><RollingAmount value={formatPounds(totalPrice)} /></dd>
            </div>
            </dl>
        </div>
    );

    if (sentTo) {
        return (
            <Modal
                isOpen={isOpen}
                title="Request sent"
                actionLabel="Done"
                onClose={handleClose}
                onSubmit={handleClose}
                body={
                    <div className="flex flex-col gap-5">
                        <div>
                            <h3 className="text-2xl font-extrabold text-ink">Thanks, your request is with the host</h3>
                            <p className="mt-2 text-neutral-600">
                                We&apos;ve emailed a copy to <span className="font-semibold text-ink">{sentTo}</span>. The host will reply by email. {replyTime}
                                Your stay isn&apos;t booked until they accept, and you won&apos;t pay anything until then.
                            </p>
                        </div>
                        {summary}
            <p className="-mt-2 text-sm text-slate-600">{CANCELLATION_POLICY_SHORT}</p>
                    </div>
                }
            />
        );
    }

    const bodyContent = (
        <div className="flex flex-col gap-6">
            <p className="text-neutral-600">
                The host will look at your request and reply by email. {replyTime} You won&apos;t pay anything yet.
            </p>

            {summary}

            <Counter
                title="Guests"
                subtitle={sofaBedGuests(listing.guestCount, listing.madeUpBeds) ? `Up to ${listing.guestCount}. Beds are made up for ${listing.madeUpBeds}; please bring bedding for the sofa bed.` : `Up to ${listing.guestCount}`}
                value={guestCount}
                onChange={onChangeGuestCount}
                max={listing.guestCount}
            />

            {(listing.extras?.length ?? 0) > 0 && (
                <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 font-semibold text-ink">Extras</legend>
                    {listing.extras!.map((extra) => (
                        <label key={extra.id} className="flex min-h-[44px] items-center gap-3 rounded-xl border border-line px-4 py-2">
                            <input type="checkbox" checked={extraIds.includes(extra.id)} onChange={() => toggleExtra(extra.id)} className="h-5 w-5 accent-primary" />
                            <span className="flex-1 font-semibold text-ink">{extra.name}</span>
                            <span className="text-sm text-slate-600">{extra.price > 0 ? extraPriceLabel(extra, formatPounds) : 'Free'}</span>
                        </label>
                    ))}
                </fieldset>
            )}

            <div className="flex flex-col gap-4 border-t border-line pt-6">
                <h3 className="text-lg font-bold text-ink">Your details</h3>
                <Input
                    id="name"
                    label="Full name"
                    autoComplete="name"
                    disabled={isLoading}
                    register={register}
                    errors={errors}
                    required
                />
                <Input
                    id="email"
                    label="Email address"
                    hint="We'll send the host's reply here."
                    autoComplete="email"
                    rules={emailRules}
                    type="email"
                    disabled={isLoading}
                    register={register}
                    errors={errors}
                    required
                />
                <Input
                    id="phone"
                    label="Phone number"
                    autoComplete="tel"
                    rules={phoneRules}
                    type="tel"
                    disabled={isLoading}
                    register={register}
                    errors={errors}
                    required
                />
                <div>
                    <label htmlFor="message" className="mb-1.5 block text-sm font-semibold text-ink">
                        Message to the host <span className="font-normal text-neutral-500">(optional)</span>
                    </label>
                    <textarea
                        id="message"
                        {...register('message')}
                        disabled={isLoading}
                        placeholder="Who's coming and what brings you to Maidenhead?"
                        className="w-full resize-none rounded-xl border border-field p-3 outline-none transition focus:border-primary disabled:cursor-not-allowed disabled:opacity-70"
                        rows={4}
                    />
                </div>
            </div>

            <div>
                <label className="flex items-start gap-3 text-sm text-neutral-700">
                    <input
                        type="checkbox"
                        {...register('acceptedTerms', { required: true })}
                        aria-invalid={errors.acceptedTerms ? true : undefined}
                        aria-describedby={errors.acceptedTerms ? 'terms-error' : undefined}
                        disabled={isLoading}
                        className="mt-0.5 h-5 w-5 accent-primary"
                    />
                    <span>
                        I have read and accept the{' '}
                        <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">booking terms and house rules</a>{' '}
                        and the{' '}
                        <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-primary underline">privacy policy</a>.
                    </span>
                </label>
                {errors.acceptedTerms && (
                    <p id="terms-error" role="alert" className="mt-2 text-sm font-medium text-rose-700">Please accept the booking terms to send your request.</p>
                )}
            </div>
        </div>
    );

    return (
        <Modal
            disabled={isLoading}
            isOpen={isOpen}
            title="Request to book"
            actionLabel="Send request"
            onClose={handleClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
        />
    );
};

export default BookingRequestModal;
