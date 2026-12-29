'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import {
    LISTING_VISIBILITY,
    LISTING_VISIBILITY_LABELS,
    ListingVisibility,
} from '@/app/libs/listingVisibility';
import { errorMessage } from '@/app/libs/errorMessage';

const DESCRIPTIONS: Record<ListingVisibility, string> = {
    published: 'Shown on the website and open for bookings.',
    hidden: 'Off the website for now (e.g. a long-term resident). Data and reservations are kept.',
    archived: 'Permanently retired (e.g. sold). Data and reservations are kept.',
};

interface ListingVisibilityControlProps {
    listingId: string;
    visibility: ListingVisibility;
}

const ListingVisibilityControl: React.FC<ListingVisibilityControlProps> = ({
    listingId,
    visibility: initialVisibility,
}) => {
    const router = useRouter();
    const [visibility, setVisibility] = useState(initialVisibility);
    const [isSaving, setIsSaving] = useState(false);

    const onChange = async (next: ListingVisibility) => {
        if (next === visibility || isSaving) return;

        setIsSaving(true);
        try {
            await axios.patch(`/api/listings/${listingId}/visibility`, { visibility: next });
            setVisibility(next);
            toast.success(`Listing is now ${LISTING_VISIBILITY_LABELS[next].toLowerCase()}`);
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, 'Failed to update visibility'));
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="rounded-2xl border border-line bg-white p-5 md:p-6">
            <h2 className="text-xl font-bold text-ink">Visibility</h2>
            <p className="mb-4 mt-1 text-sm text-slate-600">Who can see and book this home.</p>
            <div className="grid gap-3 md:grid-cols-3">
                {LISTING_VISIBILITY.map((option) => (
                    <label
                        key={option}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                            visibility === option ? 'border-primary bg-band ring-1 ring-primary' : 'border-line hover:border-primary/40'
                        } ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        <input
                            type="radio"
                            name="visibility"
                            value={option}
                            checked={visibility === option}
                            disabled={isSaving}
                            onChange={() => onChange(option)}
                            className="mt-1 accent-[#0047ab]"
                        />
                        <span>
                            <span className="block font-bold text-ink">{LISTING_VISIBILITY_LABELS[option]}</span>
                            <span className="block text-sm text-slate-600">{DESCRIPTIONS[option]}</span>
                        </span>
                    </label>
                ))}
            </div>
        </div>
    );
};

export default ListingVisibilityControl;
