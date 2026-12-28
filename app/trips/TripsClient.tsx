'use client';

import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import Container from "../components/Container";
import { useConfirm } from "../hooks/useConfirm";
import { collapseRow } from "../libs/collapseRow";
import PageHeader from "../components/account/PageHeader";
import StayRow, { stayDates } from "../components/account/StayRow";

import { SafeReservation, SafeUser } from "../types";

interface TripsClientProps {
    reservations: SafeReservation[];
    currentUser?: SafeUser | null;
}

const TripsClient: React.FC<TripsClientProps> = ({
    reservations,
}) => {
    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');
    const { ask, popup } = useConfirm();

    const onCancel = useCallback(async (id: string, home: string, row: HTMLElement | null) => {
        if (!await ask({
            title: 'Cancel this trip?',
            body: `Your dates at ${home} will be given up. You can't undo this.`,
            action: 'Cancel trip',
            keep: 'Keep trip',
        })) return;
        setDeletingId(id);

        axios.delete(`/api/reservations/${id}`)
        .then(async () => {
            toast.success("Reservation cancelled")
            await collapseRow(row);
            // Ensure data is up to date
            router.refresh();
        })
        .catch((error) => {
            toast.error(error?.response?.data?.error);
        })
        .finally(() => {
            setDeletingId('');
        });
    }, [router, ask])

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = reservations.filter((r) => stayDates(r).end >= today);
    const past = reservations.filter((r) => stayDates(r).end < today);

    const section = (title: string, list: SafeReservation[], canCancel: boolean) => list.length > 0 && (
        <section className="mt-8 first:mt-0">
            <h2 className="mb-3 text-lg font-bold text-ink">{title}</h2>
            <ul className="space-y-3">
                {list.map((reservation) => (
                    <StayRow
                        key={reservation.id}
                        reservation={reservation}
                        actions={canCancel && (
                            <button
                                type="button"
                                onClick={(e) => onCancel(reservation.id, reservation.listing.title, e.currentTarget.closest('li'))}
                                disabled={deletingId === reservation.id}
                                className="press min-h-[44px] rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                            >
                                {deletingId === reservation.id ? 'Cancelling…' : 'Cancel trip'}
                            </button>
                        )}
                    />
                ))}
            </ul>
        </section>
    );

    return (
        <Container>
            <PageHeader title="My trips" subtitle="Your upcoming and past stays with us." />
            {section('Upcoming', upcoming, true)}
            {section('Past', past, false)}
            {popup}
        </Container>
    )
}

export default TripsClient;
