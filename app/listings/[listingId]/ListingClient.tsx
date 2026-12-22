'use client';

import { includedGuestsNote, nightlyPriceLabel } from '@/app/libs/pricing';
import { useCallback, useMemo, useState } from "react";
import { checkInHasPassed, emptyRange } from "@/app/libs/dateRange";
import { listingHost } from "@/app/libs/host";

import { PublicUser, SafeListing, BookedDates, SafeUser } from "@/app/types";
import Container from "@/app/components/Container";
import ListingHead from "@/app/components/listings/ListingHead";
import ListingInfo, { StayRules } from "@/app/components/listings/ListingInfo";
import useBookingRequestModal from "@/app/hooks/useBookingRequestModal";
import useUkToday from "@/app/hooks/useUkToday";
import { eachDayOfInterval } from "date-fns";
import { toCalendarDay } from "@/app/libs/stayDates";
import ListingReservation from "@/app/components/listings/ListingReservation";
import BookingRequestModal from "@/app/components/modals/BookingRequestModal";
import { Range } from "react-date-range";


interface ListingClientProps {
    // Only the dates: this page is public, so no prices, guests or notes
    reservations?: BookedDates[];
    listing: SafeListing & {
        user: PublicUser;
    };
    currentUser?: SafeUser | null;
    stayRules?: StayRules | null;
    initialGuests?: number | null; // from a search
}

const ListingClient: React.FC<ListingClientProps> = ({
    reservations = [],
    listing,
    currentUser,
    stayRules,
    initialGuests,
}) => {

    const bookingRequestModal = useBookingRequestModal();

    // Check for dates that are already reserved
    const disabledDates = useMemo(() => {
        let dates: Date[] = [];

        reservations.forEach((reservation) => {
            const range = eachDayOfInterval({
                start: toCalendarDay(reservation.startDate),
                end: toCalendarDay(reservation.endDate),
            });

            // Only disable dates that are truly occupied (between check-in and check-out)
            // Check-in dates can serve as check-out dates for previous bookings
            // Check-out dates can serve as check-in dates for next bookings
            const occupiedDates = range.slice(1, -1); // Remove both first and last dates
            dates = [...dates, ...occupiedDates];
        });

        return dates;
    }, [reservations]);

    // Price for the searched number of guests, or "from" the base price
    const nightly = nightlyPriceLabel(listing, initialGuests);

    // States
    const [ dateRange, setDateRange ] = useState<Range>(emptyRange);

    // A tab left open overnight can hold a check-in day that has gone by. Treat
    // it as nothing chosen, and say why, until new dates are picked.
    const datesPassed = checkInHasPassed(dateRange, useUkToday());
    const selectableRange = useMemo(() => (datesPassed ? emptyRange() : dateRange), [datesPassed, dateRange]);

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
                        id={listing.id}
                        currentUser={currentUser}
                    />
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-7 md:gap-10">
                        <ListingInfo
                            host={listingHost(listing)}
                            minStay={listing.minStay || 2}
                            description={listing.description}
                            roomCount={listing.roomCount}
                            guestCount={listing.guestCount}
                            bathroomCount={listing.bathroomCount}
                            areaName={listing.areaName}
                            areaLat={listing.areaLat}
                            areaLng={listing.areaLng}
                            stayRules={stayRules}
                        />
                        <div className="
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
                                disabledDates={disabledDates}
                                minStay={listing.minStay || 2} // default min 2 nights
                            />
                        </div>
                    </div>
                </div>
            </section>
            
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