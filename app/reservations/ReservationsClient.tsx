'use client';

import { toast } from "react-hot-toast";
import axios from "axios";
import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

// Types
import { SafeReservation, SafeUser } from "../types";
import { isSyncedReservation } from "../libs/reservationSource";

// Components
import Heading from "../components/Heading";
import Container from "../components/Container";
import ListingCard from "../components/listings/ListingCard";
import Modal from "../components/modals/Modal";

interface ReservationsClientProps {
    reservations: SafeReservation[];
    currentUser?: SafeUser | null;
}

const ReservationsClient: React.FC<ReservationsClientProps> = ({
    reservations,
    currentUser,
}) => {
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
                Are you sure you want to cancel this guest&apos;s reservation? This action cannot be undone.
            </p>
        </div>
    );

    return (
        <Container>
            <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
                <Heading
                    level={1}
                    title="Reservations"
                    subtitle="Bookings currently associated with your homes."
                />

                {reservations.some(isSyncedReservation) && (
                    <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
                        <p className="text-sm text-amber-800">
                            <span className="font-semibold">Imported reservations</span> cannot be cancelled here.
                            Please use the original platform to modify these bookings.
                        </p>
                    </div>
                )}

                <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
                    {reservations.map((reservation) => {
                        const isImported = isSyncedReservation(reservation);

                        return (
                            <ListingCard
                                key={reservation.id}
                                data={reservation.listing}
                                reservation={reservation}
                                actionId={reservation.id}
                                onAction={onCancel}
                                disabled={deletingId === reservation.id || isImported}
                                actionLabel={isImported ? "Imported Reservation" : "Cancel Guest's Reservation"}
                                actionDanger={!isImported}
                                currentUser={currentUser}
                            />
                        );
                    })}
                </div>
            </section>

            <Modal
                isOpen={showConfirmModal}
                onClose={handleCancelModal}
                onSubmit={handleConfirmCancel}
                title="Cancel Reservation"
                body={bodyContent}
                actionLabel={!!deletingId ? "Cancelling..." : "Yes, Cancel Reservation"}
                secondaryAction={handleCancelModal}
                secondaryActionLabel="Keep Reservation"
                disabled={!!deletingId}
                danger
            />
        </Container>
    )
}

export default ReservationsClient;