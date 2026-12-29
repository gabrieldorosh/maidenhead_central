'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';

export interface OfferChange {
    id: string;
    name: string;
    path: string;
    data: { discounts: object[] };
}

// Saves each home's whole list of discounts at once.
const AddOffers: React.FC<{ homes: OfferChange[] }> = ({ homes }) => {
    const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
    const [saved, setSaved] = useState<string[]>([]);
    const [error, setError] = useState('');

    const run = async () => {
        setState('working');
        setError('');
        try {
            for (const { id, data } of homes.filter((home) => !saved.includes(home.id))) {
                await axios.patch(`/api/listings/${id}`, data);
                setSaved((current) => [...current, id]);
            }
            setState('done');
        } catch (e) {
            setError((axios.isAxiosError(e) && e.response?.data?.error) || 'Something went wrong.');
            setState('ready');
        }
    };

    if (state === 'done') {
        return (
            <div role="status">
                <p className="font-semibold text-ink">Done. The January offers are live.</p>
                <ul className="mt-3 space-y-1">
                    {homes.map(({ name, path }) => (
                        <li key={path}><Link href={path} className="inline-flex min-h-[44px] items-center font-semibold text-primary underline underline-offset-2">See {name}</Link></li>
                    ))}
                </ul>
            </div>
        );
    }

    return (
        <>
            <button
                type="button"
                onClick={run}
                disabled={state === 'working'}
                className="press min-h-[48px] rounded-xl bg-primary px-6 font-bold text-white transition hover:bg-primary-deep disabled:opacity-60"
            >
                {state === 'working' ? 'Saving…' : 'Add the January offers'}
            </button>
            {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error} Tap the button to try again.</p>}
        </>
    );
};

export default AddOffers;
