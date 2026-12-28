'use client';

import { includedGuestsNote, nightlyPriceLabel } from '@/app/libs/pricing';
import { useCallback, useMemo, useRef, useState } from "react";
import { checkInHasPassed, emptyRange } from "@/app/libs/dateRange";
import { listingHost } from "@/app/libs/host";

import { PublicUser, SafeListing, BookedDates, SafeUser } from "@/app/types";
import Container from "@/app/components/Container";
import ListingHead from "@/app/components/listings/ListingHead";
import ListingInfo, { StayRules } from "@/app/components/listings/ListingInfo";
import useBookingRequestModal from "@/app/hooks/useBookingRequestModal";
import useUkToday from "@/app/hooks/useUkToday";
import { stayIsFree, unbookableDays } from "@/app/libs/unbookableDays";
import ListingReservation from "@/app/components/listings/ListingReservation";
import BookingRequestModal from "@/app/components/modals/BookingRequestModal";
import WhatsAppButton from "@/app/components/WhatsAppButton";
import PhoneBookingBar from "@/app/components/listings/PhoneBookingBar";
import { PublicReview } from "@/app/libs/reviews";
import { parseISO } from "date-fns";
import { Range } from "react-date-range";


interface ListingClientProps {
    // Only the dates: this page is public, so no prices, guests or notes
    reservations?: BookedDates[];
    listing: SafeListing & {
        user: PublicUser;
    };
    currentUser?: SafeUser | null;
    stayRules?: StayRules | null;
    reviews?: PublicReview[];
    initialGuests?: number | null; // from a search
    initialStay?: { start: string | null; end: string | null }; // from a search
    whatsappHref?: string | null; // null when no number is set
}

const ListingClient: React.FC<ListingClientProps> = ({
    reservations = [],
    listing,
    currentUser,
    stayRules,
    reviews = [],
    initialGuests,
    initialStay,
    whatsappHref,
}) => {

    const bookingRequestModal = useBookingRequestModal();

    const minStay = listing.minStay || 2; // default min 2 nights
    const today = useUkToday();

    // Days that are booked, or free but in a gap too short for the minimum stay
    const unbookable = useMemo(() => unbookableDays(reservations, minStay, today), [reservations, minStay, today]);

    // Price for the searched number of guests, or "from" the base price
    const nightly = nightlyPriceLabel(listing, initialGuests);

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

    // Open booking request modal
    const onCreateReservation = useCallback(() => {
        bookingRequestModal.onOpen();
    }, [bookingRequestModal]);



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
                            amenities={listing.amenities}
                            description={listing.description}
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
                                priceFrom={nightly.from}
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
                                    <WhatsAppButton href={whatsappHref} raised />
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
                dateRange={selectableRange}
                discounts={listing.discounts}
                cleaningFee={listing.cleaningFee}
                onReserve={onCreateReservation}
            />

            <BookingRequestModal
                isOpen={bookingRequestModal.isOpen}
                onClose={bookingRequestModal.onClose}
                listing={{
                    id: listing.id,
                    title: listing.title,
                    price: listing.price,
                    guestCount: listing.guestCount,
                    minStay: listing.minStay,
                    includedGuests: listing.includedGuests,
                    extraGuestFee: listing.extraGuestFee,
                    discounts: listing.discounts,
                    cleaningFee: listing.cleaningFee,
                    extras: listing.extras,
                }}
                dateRange={dateRange}
                datesPassed={datesPassed}
                initialGuestCount={initialGuests}
            />
        </Container>
    )
}

export default ListingClient;