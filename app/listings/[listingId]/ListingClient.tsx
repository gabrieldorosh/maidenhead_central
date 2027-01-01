'use client';

import { includedGuestsNote, nightlyPriceLabel } from '@/app/libs/pricing';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkInHasPassed, emptyRange, isRealDate } from "@/app/libs/dateRange";
import { listingHost } from "@/app/libs/host";
import { countStep } from "@/app/libs/visitCounting";
import { airbnbUrl } from "@/app/libs/airbnbReviews";
import { listingSlug } from "@/app/libs/listingAddress";

import { PublicUser, SafeListing, BookedDates, SafeUser } from "@/app/types";
import Container from "@/app/components/Container";
import ListingHead from "@/app/components/listings/ListingHead";
import ListingInfo, { StayRules } from "@/app/components/listings/ListingInfo";
import { useBookingRequestModal } from "@/app/hooks/modals";
import useUkToday from "@/app/hooks/useUkToday";
import { stayIsFree, unbookableDays } from "@/app/libs/unbookableDays";
import ListingReservation from "@/app/components/listings/ListingReservation";
import WhatsAppButton from "@/app/components/WhatsAppButton";
import PhoneBookingBar from "@/app/components/listings/PhoneBookingBar";
import { PublicReview } from "@/app/libs/reviews";
import { parseISO } from "date-fns";
import { Range } from "react-date-range";
import dynamic from "next/dynamic";

const BookingRequestModal = dynamic(() => import("@/app/components/modals/BookingRequestModal"));

interface ListingClientProps {
    // Only the dates: this page is public, so no prices, guests or notes
    reservations?: BookedDates[];
    about: React.ReactNode; // the description, formatted on the server
    listing: SafeListing & {
        user: PublicUser;
    };
    currentUser?: SafeUser | null;
    stayRules?: StayRules | null;
    reviews?: PublicReview[];
    initialGuests?: number | null; // from a search
    initialStay?: { start: string | null; end: string | null }; // from a search
    replyTime: string; // e.g. "We usually answer booking requests within 3 hours."
    whatsappHref?: string | null; // null when no number is set
}

const ListingClient: React.FC<ListingClientProps> = ({
    reservations = [],
    about,
    listing,
    currentUser,
    stayRules,
    reviews = [],
    initialGuests,
    initialStay,
    replyTime,
    whatsappHref,
}) => {

    const bookingRequestModal = useBookingRequestModal();

    const minStay = listing.minStay || 2; // default min 2 nights
    const today = useUkToday();

    // Days that are booked, or free but in a gap too short for the minimum stay
    const unbookable = useMemo(() => unbookableDays(reservations, minStay, today), [reservations, minStay, today]);

    // How many are coming: from the search, else empty until the guest says.
    // Shared by the booking box and the request form, so they always agree.
    const [guests, setGuests] = useState<number | null>(initialGuests ?? null);
    // Price for that many guests, or the base price until it's known
    const nightly = nightlyPriceLabel(listing, guests);

    // States
    const [ dateRange, setDateRange ] = useState<Range>(() => {
        const { start, end } = initialStay ?? {};
        // Skipped if someone else has booked them, or they are over
        return start && end && stayIsFree(reservations, start, end, today)
            ? { startDate: parseISO(start), endDate: parseISO(end), key: 'selection' }
            : emptyRange();
    });

    // A tab left open overnight can hold a check-in day that has gone by. Treat
    // it as nothing chosen, and say why, until new dates are picked.
    const datesPassed = checkInHasPassed(dateRange, today);
    const selectableRange = useMemo(() => (datesPassed ? emptyRange() : dateRange), [datesPassed, dateRange]);

    const bookingBox = useRef<HTMLDivElement>(null);

    // The form's code comes straight away for a guest who arrives with dates,
    // and otherwise once the page has settled, so it's there when it's needed
    const [formReady, setFormReady] = useState(false);
    const datesChosen = isRealDate(dateRange.startDate) && isRealDate(dateRange.endDate);
    useEffect(() => {
        const timer = window.setTimeout(() => setFormReady(true), datesChosen ? 0 : 1500);
        return () => window.clearTimeout(timer);
    }, [datesChosen]);

    // Counted once a visit, however often the dates change
    const stayChosen = datesChosen && dateRange.endDate! > dateRange.startDate!; // one tap sets both to the same day
    const countedDates = useRef(false);
    useEffect(() => {
        if (!stayChosen || countedDates.current) return;
        countedDates.current = true;
        countStep('dates', listing.id);
    }, [stayChosen, listing.id]);

    // Open booking request modal
    const onCreateReservation = useCallback(() => {
        setFormReady(true); // stays, so closing the form keeps what was typed
        bookingRequestModal.onOpen();
        countStep('form', listing.id);
    }, [bookingRequestModal, listing.id]);



    return (
        <Container>
            <section className="py-6 md:py-10">
                <div className="flex flex-col gap-6">
                    <ListingHead 
                        title={listing.title}
                        imageSrc={listing.imageSrc}
                        images={listing.images ?? []}
                        areaName={listing.areaName}
                        reviews={reviews}
                        id={listing.id}
                        currentUser={currentUser}
                    />
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-7 md:gap-10">
                        <ListingInfo
                            host={listingHost(listing)}
                            minStay={minStay}
                            title={listing.title}
                            amenities={listing.amenities}
                            rooms={listing.rooms}
                            extras={listing.extras}
                            madeUpBeds={listing.madeUpBeds}
                            accessNotes={listing.accessNotes}
                            airbnbReviews={airbnbUrl(listingSlug(listing))}
                            description={about}
                            roomCount={listing.roomCount}
                            guestCount={listing.guestCount}
                            bathroomCount={listing.bathroomCount}
                            areaName={listing.areaName}
                            areaLat={listing.areaLat}
                            areaLng={listing.areaLng}
                            stayRules={stayRules}
                            reviews={reviews}
                        />
                        <div ref={bookingBox} className="
                                scroll-mt-20
                                order-first
                                mb-10
                                md:order-last
                                md:col-span-3
                                md:sticky
                                md:top-[93px]
                                md:self-start
                            "
                        >
                            <ListingReservation
                                price={nightly.amount}
                                guests={guests}
                                maxGuests={listing.guestCount}
                                onChangeGuests={setGuests}
                                discounts={listing.discounts}
                                cleaningFee={listing.cleaningFee}
                                priceForGuests={nightly.forGuests}
                                guestsNote={includedGuestsNote(listing)}
                                onChangeDate={(value) => setDateRange(value)}
                                dateRange={selectableRange}
                                datesPassed={datesPassed}
                                onSubmit={onCreateReservation}
                                bookedDates={unbookable.booked}
                                tooShortDates={unbookable.tooShort}
                                minStay={minStay}
                            />
                            {whatsappHref && (
                                <div className="mt-3">
                                    <WhatsAppButton href={whatsappHref} raised homeId={listing.id} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <PhoneBookingBar
                bookingBox={bookingBox}
                price={nightly.amount}
                minStay={minStay}
                guests={guests}
                dateRange={selectableRange}
                discounts={listing.discounts}
                cleaningFee={listing.cleaningFee}
                onReserve={onCreateReservation}
            />

            {formReady && (
                // Its own boundary, or the whole page would blink while it loads
                <Suspense fallback={null}>
                    <BookingRequestModal
                        replyTime={replyTime}
                        isOpen={bookingRequestModal.isOpen}
                        onClose={bookingRequestModal.onClose}
                        listing={{
                            id: listing.id,
                            title: listing.title,
                            price: listing.price,
                            guestCount: listing.guestCount,
                            madeUpBeds: listing.madeUpBeds,
                            minStay: listing.minStay,
                            includedGuests: listing.includedGuests,
                            extraGuestFee: listing.extraGuestFee,
                            discounts: listing.discounts,
                            cleaningFee: listing.cleaningFee,
                            extras: listing.extras,
                        }}
                        dateRange={dateRange}
                        datesPassed={datesPassed}
                        guestCount={guests ?? 1}
                        onChangeGuestCount={setGuests}
                    />
                </Suspense>
            )}
        </Container>
    )
}

export default ListingClient;