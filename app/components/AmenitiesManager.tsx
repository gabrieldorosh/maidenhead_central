'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { AMENITIES, knownAmenities } from '@/app/libs/amenities';
import { AMENITY_ICONS } from './listings/amenityIcons';

interface AmenitiesManagerProps {
    listingId: string;
    amenities: string[];
}

// Ticks for what guests can use at one home
const AmenitiesManager: React.FC<AmenitiesManagerProps> = ({ listingId, amenities }) => {
    const router = useRouter();
    const [saved, setSaved] = useState<string[]>(() => knownAmenities(amenities).map(({ key }) => key));
    const [chosen, setChosen] = useState<string[]>(saved);
    const [saving, setSaving] = useState(false);

    const changed = chosen.length !== saved.length || chosen.some((key) => !saved.includes(key));
    const toggle = (key: string) =>
        setChosen((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        try {
            const { data } = await axios.patch(`/api/listings/${listingId}`, { amenities: chosen });
            setSaved(data.amenities);
            setChosen(data.amenities);
            toast.success('List saved');
            router.refresh();
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the list. Try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={save} className="mt-4" aria-label="What this home has">
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                {AMENITIES.map(({ key, label }) => {
                    const Icon = AMENITY_ICONS[key];
                    return (
                        <li key={key}>
                            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-ink">
                                <input
                                    type="checkbox"
                                    checked={chosen.includes(key)}
                                    onChange={() => toggle(key)}
                                    disabled={saving}
                                    className="h-5 w-5 shrink-0 accent-primary"
                                />
                                <Icon size={20} className="shrink-0 text-primary" aria-hidden="true" />
                                {label}
                            </label>
                        </li>
                    );
                })}
            </ul>
            <div className="mt-4 sm:max-w-[12rem]">
                <Button small type="submit" label={saving ? 'Saving...' : 'Save list'} disabled={saving || !changed} />
            </div>
        </form>
    );
};

export default AmenitiesManager;
