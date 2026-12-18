'use client';

import { toast } from "react-hot-toast";
import axios from "axios";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

// Types
import { SafeReservation, SafeUser } from "../types";
import { isSyncedReservation } from "../libs/reservationSource";

// Components
import PageHeader from "../components/account/PageHeader";
import StayRow, { stayDates } from "../components/account/StayRow";
import Container from "../components/Container";
import Modal from "../components/modals/Modal";
import HostCalendar from "../components/account/HostCalendar";

interface ReservationsClientProps {
    reservations: SafeReservation[];
    // Homes for the calendar view, so homes with nothing booked still get a row
    listings?: { id: string; title: string }[];
    currentUser?: SafeUser | null;
}

const ReservationsClient: React.FC<ReservationsClientProps> = ({
    reservations,
    listings = [],
}) => {
    const [view, setView] = useState<'list' | 'calendar'>('list');
    const calendarListings = useMemo(() => {
        const all = new Map(listings.map((l) => [l.id, l]));
        reservations.forEach((r) => { if (!all.has(r.listingId)) all.set(r.listingId, { id: r.listingId, title: r.listing.title }); });
        return [...all.values()];
    }, [listings, reservations]);
    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [reservationToCancel, setReservationToCancel] = useState<string | null>(null);

    const onCancel = useCallback((id: string) => {
        const reservation = reservations.find(r => r.id === id);
        
        // Imported reservations can't be cancelled here
        if (reservation && isSyncedReservation(reservation)) {
            toast.error("This reservation was imported from an external calendar and cannot be cancelled from Maidenhead Central. Please cancel it from the original booking platform.");
            return;
        }

        setReservationToCancel(id);
        setShowConfirmModal(true);
    }, [reservations]);

    const handleConfirmCancel = useCallback(async () => {
        if (!reservationToCancel) return;

        setDeletingId(reservationToCancel);

        try {
            await axios.delete(`/api/reservations/${reservationToCancel}`);
            toast.success("Reservation cancelled successfully");
            router.refresh();
        } catch (error) {
            const message = axios.isAxiosError<{ error?: string }>(error) ? error.response?.data?.error : undefined;
            toast.error(message || "Failed to cancel reservation");
        } finally {
            setDeletingId('');
            setShowConfirmModal(false);
            setReservationToCancel(null);
        }
    }, [reservationToCancel, router]);

    const handleCancelModal = useCallback(() => {
        setShowConfirmModal(false);
        setReservationToCancel(null);
    }, []);

    // Cancel modal
    const bodyContent = (
        <div className="text-center">
            <p className="text-neutral-600">
                The dates will open up again on the website. Let the guest know yourself: this doesn&apos;t email them. You can&apos;t undo this.
            </p>
        </div>
    );

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = reservations.filter((r) => stayDates(r).end >= today);
    const past = reservations.filter((r) => stayDates(r).end < today).reverse();

    const section = (title: string, list: SafeReservation[], canCancel: boolean) => list.length > 0 && (
        <section className="mt-8 first:mt-0">
            <h2 className="mb-3 text-lg font-bold text-ink">{title} <span className="font-medium text-slate-500">({list.length})</span></h2>
            <ul className="space-y-3">
                {list.map((reservation) => {
                    const isImported = isSyncedReservation(reservation);
                    return (
                        <StayRow
                            key={reservation.id}
                            reservation={reservation}
                            showSource
                            actions={canCancel && (isImported ? (
                                <span className="text-sm text-slate-600">Change this on Airbnb</span>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => onCancel(reservation.id)}
                                    disabled={deletingId === reservation.id}
                                    className="min-h-[44px] rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                                >
                                    Cancel booking
                                </button>
                            ))}
                        />
                    );
                })}
            </ul>
        </section>
    );

    return (
        <Container>
            <PageHeader
                title="Reservations"
                subtitle="Every booked stay across your homes, from the website and from Airbnb."
                actions={
                    <div role="tablist" aria-label="View" className="flex gap-1 rounded-xl bg-band p-1">
                        {(['list', 'calendar'] as const).map((value) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={view === value}
                                onClick={() => setView(value)}
                                className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition ${view === value ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-ink'}`}
                            >
                                {value === 'list' ? 'List' : 'Calendar'}
                            </button>
                        ))}
                    </div>
                }
            />
            {view === 'calendar' ? (
                <HostCalendar listings={calendarListings} reservations={reservations} />
            ) : reservations.length === 0 ? (
                <p className="text-slate-600">No reservations yet. Accepted bookings and stays synced from Airbnb will appear here.</p>
            ) : (
                <>
                    {section('Upcoming', upcoming, true)}
                    {section('Past', past, false)}
                </>
            )}

            <Modal
                isOpen={showConfirmModal}
                onClose={handleCancelModal}
                onSubmit={handleConfirmCancel}
                title="Cancel this booking?"
                body={bodyContent}
                actionLabel={!!deletingId ? "Cancelling..." : "Cancel booking"}
                secondaryAction={handleCancelModal}
                secondaryActionLabel="Keep booking"
                disabled={!!deletingId}
                danger
            />
        </Container>
    )
}

export default ReservationsClient;