'use client';

import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import { useState } from "react";

import Container from "../components/Container";
import PageHeader from "../components/account/PageHeader";
import { useRentModal } from "@/app/hooks/modals";
import { useConfirm } from "../hooks/useConfirm";
import { errorMessage } from "../libs/errorMessage";
import { collapseRow } from "../libs/collapseRow";
import ManageListingCard from "../components/listings/ManageListingCard";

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
    const { ask, popup } = useConfirm();

    const onDelete = async (listing: SafeListing) => {
        if (!await ask({
            title: 'Delete this listing?',
            body: (
                <>
                    Delete <span className="font-semibold text-slate-800">{listing.title}</span>?
                    <span className="mt-2 block text-sm">
                        This removes the listing and its bookings for good. To take it off the website for now, hide it instead.
                    </span>
                </>
            ),
            action: 'Delete listing',
            keep: 'Keep listing',
        })) return;

        setDeletingId(listing.id);
        try {
            await axios.delete(`/api/listings/${listing.id}`);
            toast.success('Listing deleted successfully.');
            await collapseRow(document.getElementById(`home-${listing.id}`));
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't delete the listing. Try again."));
        } finally {
            setDeletingId('');
        }
    };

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
                        onDelete={() => onDelete(listing)}
                        disabled={deletingId === listing.id}
                    />
                ))}
            </div>

            {popup}
        </Container>
    )
}

export default ListingsClient;
