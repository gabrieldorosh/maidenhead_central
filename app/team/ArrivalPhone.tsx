'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import { useUnsavedChangesWarning } from '../hooks/useUnsavedChangesWarning';
import { errorMessage } from '@/app/libs/errorMessage';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

// The number paid guests can ring about getting in or their stay
const ArrivalPhone = () => {
    const [number, setNumber] = useState('');
    const [saved, setSaved] = useState<string | null>(null); // null until loaded
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        axios.get('/api/settings/arrival-phone')
            .then(({ data }) => {
                setNumber(data.number ?? '');
                setSaved(data.number ?? '');
            })
            .catch((error) => toast.error(errorMessage(error, 'Could not load the arrival number')));
    }, []);

    const dirty = saved !== null && number !== saved;
    useUnsavedChangesWarning(dirty && !isSaving);

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            const { data } = await axios.put('/api/settings/arrival-phone', { number });
            setNumber(data.number ?? '');
            setSaved(data.number ?? '');
            toast.success(data.number ? 'Arrival number saved' : 'Arrival number removed');
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save. Try again."));
        } finally {
            setIsSaving(false);
        }
    };

    const disabled = saved === null || isSaving;

    return (
        <form onSubmit={save} className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5" aria-labelledby="arrival-heading">
            <div>
                <h2 id="arrival-heading" className="text-lg font-bold text-ink">Number to call on arrival</h2>
                <p className="text-sm text-slate-600">Guests who have paid get this in their emails, in case they can&apos;t get in. It isn&apos;t shown on the website. Leave it empty to leave it out.</p>
            </div>
            <div>
                <label htmlFor="arrival-phone" className="mb-1.5 block text-sm font-semibold text-ink">Phone number</label>
                <input id="arrival-phone" type="tel" autoComplete="off" maxLength={30} value={number} disabled={disabled}
                    onChange={(e) => setNumber(e.target.value)} className={inputClass} />
            </div>
            <button type="submit" disabled={disabled || !dirty} className="press min-h-[48px] rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-60 sm:self-start">
                {isSaving ? 'Saving…' : 'Save'}
            </button>
        </form>
    );
};

export default ArrivalPhone;
