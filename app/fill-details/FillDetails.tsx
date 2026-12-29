'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';

const FillDetails: React.FC<{ homes: { name: string; path: string }[] }> = ({ homes }) => {
    const [state, setState] = useState<'ready' | 'working' | 'done'>('ready');
    const [error, setError] = useState('');

    const run = async () => {
        setState('working');
        setError('');
        try {
            await axios.post('/api/fill-details');
            setState('done');
        } catch (e) {
            setError((axios.isAxiosError(e) && e.response?.data?.error) || 'Something went wrong.');
            setState('ready');
        }
    };

    if (state === 'done') {
        return (
            <div role="status">
                <p className="font-semibold text-ink">Done. The new details are live.</p>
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
                {state === 'working' ? 'Filling in…' : 'Fill in these details'}
            </button>
            {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error} It&apos;s safe to tap the button again.</p>}
        </>
    );
};

export default FillDetails;
