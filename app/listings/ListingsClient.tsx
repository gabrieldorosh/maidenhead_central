'use client';

import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import Container from "../components/Container";
import PageHeader from "../components/account/PageHeader";
import useRentModal from "../hooks/useRentModal";
import { collapseRow } from "../libs/collapseRow";
import ManageListingCard from "../components/listings/ManageListingCard";
import Modal from "../components/modals/Modal";

import { SafeListing } from "../types";

interface ListingsClientProps {
    listings: SafeListing[];
}

const ListingsClient: React.FC<ListingsClientProps> = ({
    listings,
}) => {
    const router = useRouter();
    const rentModal = useRentModal();
    const [deletingId, setDeletingId] = useState('');
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [listingToDelete, setListingToDelete] = useState<SafeListing | null>(null);

    const requestDelete = useCallback((id: string) => {
        const listing = listings.find((item) => item.id === id);
        if (!listing) {
            return;
        }

        setListingToDelete(listing);
        setShowConfirmModal(true);
    }, [listings]);

    const handleConfirmDelete = useCallback(() => {
        if (!listingToDelete) {
            return;
        }

        setDeletingId(listingToDelete.id);
        setShowConfirmModal(false);

        axios.delete(`/api/listings/${listingToDelete.id}`)
        .then(async () => {
            toast.success("Listing deleted successfully.");
            await collapseRow(document.getElementById(`home-${listingToDelete.id}`));
            // Ensure data is up to date
            router.refresh();
        })
        .catch((error) => {
            toast.error(error?.response?.data?.error);
        })
        .finally(() => {
            setDeletingId('');
            setListingToDelete(null);
        });
    }, [listingToDelete, router]);

    const handleCloseConfirmModal = useCallback(() => {
        setShowConfirmModal(false);
        setListingToDelete(null);
    }, []);

    const deleteBody = (
        <div className="text-center text-slate-600">
            <p>
                Delete <span className="font-semibold text-slate-800">{listingToDelete?.title}</span>?
            </p>
            <p className="mt-2 text-sm">
                This removes the listing and its bookings for good. To take it off the website for now, hide it instead.
            </p>
        </div>
    );

    return (
        <Container>
            <PageHeader
                title="Homes"
                subtitle="Prices, visibility, calendar sync and check-in details for each home."
                actions={
                    <button type="button" onClick={rentModal.onOpen} className="press min-h-[44px] rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary-deep">
                        Add a property
                    </button>
                }
            />
            <div className="space-y-3">
                {listings.map((listing) => (
                    <ManageListingCard
                        key={listing.id}
                        data={listing}
                        onDelete={requestDelete}
                        disabled={deletingId === listing.id}
                    />
                ))}
            </div>

            <Modal
                isOpen={showConfirmModal}
                onClose={handleCloseConfirmModal}
                onSubmit={handleConfirmDelete}
                title="Delete this listing?"
                body={deleteBody}
                actionLabel={deletingId ? "Deleting..." : "Delete listing"}
                secondaryAction={handleCloseConfirmModal}
                secondaryActionLabel="Keep listing"
                disabled={!!deletingId}
                danger
            />
        </Container>
    )
}

export default ListingsClient;