'use client';

import { useState } from 'react';

import Button from './Button';
import { AMENITIES, knownAmenities } from '@/app/libs/amenities';
import { AMENITY_ICONS } from './listings/amenityIcons';
import { useSaveListing } from '@/app/hooks/useSaveListing';

interface AmenitiesManagerProps {
    listingId: string;
    amenities: string[];
}

// Ticks for what guests can use at one home
const AmenitiesManager: React.FC<AmenitiesManagerProps> = ({ listingId, amenities }) => {
    const { save, saving } = useSaveListing(listingId);
    const [saved, setSaved] = useState<string[]>(() => knownAmenities(amenities).map(({ key }) => key));
    const [chosen, setChosen] = useState<string[]>(saved);

    const changed = chosen.length !== saved.length || chosen.some((key) => !saved.includes(key));
    const toggle = (key: string) =>
        setChosen((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        save({ amenities: chosen }, {
            done: 'List saved',
            failed: "Couldn't save the list. Try again.",
            onSaved: ({ amenities: now }) => { setSaved(now); setChosen(now); },
        });
    };

    return (
        <form onSubmit={submit} className="mt-4" aria-label="What this home has">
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
