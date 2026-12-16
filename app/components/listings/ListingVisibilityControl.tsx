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
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to update visibility');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="p-6 border rounded-lg">
            <h3 className="text-lg font-semibold mb-4">Visibility</h3>
            <div className="flex flex-col gap-3">
                {LISTING_VISIBILITY.map((option) => (
                    <label
                        key={option}
                        className={`flex items-start gap-3 p-3 border rounded-md cursor-pointer ${
                            visibility === option ? 'border-black' : 'border-neutral-200'
                        } ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        <input
                            type="radio"
                            name="visibility"
                            value={option}
                            checked={visibility === option}
                            disabled={isSaving}
                            onChange={() => onChange(option)}
                            className="mt-1"
                        />
                        <span>
                            <span className="block font-medium">{LISTING_VISIBILITY_LABELS[option]}</span>
                            <span className="block text-sm text-neutral-500">{DESCRIPTIONS[option]}</span>
                        </span>
                    </label>
                ))}
            </div>
        </div>
    );
};

export default ListingVisibilityControl;
