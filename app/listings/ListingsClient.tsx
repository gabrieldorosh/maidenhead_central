'use client';

import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import Container from "../components/Container";
import Heading from "../components/Heading";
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
        .then(() => {
            toast.success("Listing deleted successfully.");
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
                This action permanently removes the listing and cannot be undone.
            </p>
        </div>
    );

    return (
        <Container>
            <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
                <Heading
                    level={1}
                    title="My Listings"
                    subtitle="Manage your properties, rates, and calendar sync settings."
                />
                <div className="
                    mt-8
                    grid
                    grid-cols-1
                    gap-6
                    sm:grid-cols-2
                    xl:grid-cols-3
                ">
                    {listings.map((listing) => (
                        <ManageListingCard
                            key={listing.id}
                            data={listing}
                            onDelete={requestDelete}
                            disabled={deletingId === listing.id}
                        />
                    ))}
                </div>
            </section>

            <Modal
                isOpen={showConfirmModal}
                onClose={handleCloseConfirmModal}
                onSubmit={handleConfirmDelete}
                title="Delete Listing"
                body={deleteBody}
                actionLabel={deletingId ? "Deleting..." : "Yes, Delete Listing"}
                secondaryAction={handleCloseConfirmModal}
                secondaryActionLabel="Keep Listing"
                disabled={!!deletingId}
                danger
            />
        </Container>
    )
}

export default ListingsClient;