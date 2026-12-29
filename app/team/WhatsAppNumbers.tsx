'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';

import { useUnsavedChangesWarning } from '../hooks/useUnsavedChangesWarning';
import { WhatsAppSettings } from '../libs/whatsapp';

type Listing = { id: string; title: string };
type Numbers = { shared: string; homes: Record<string, string> };

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

const toNumbers = (settings: WhatsAppSettings): Numbers => ({
    shared: settings.number ?? '',
    homes: Object.fromEntries(settings.homes.map((home) => [home.listingId, home.number])),
});

// The number behind the "Ask a question on WhatsApp" button on guest pages
const WhatsAppNumbers = () => {
    const [listings, setListings] = useState<Listing[]>([]);
    const [numbers, setNumbers] = useState<Numbers>({ shared: '', homes: {} });
    const [saved, setSaved] = useState<Numbers | null>(null); // null until loaded
    const [perHome, setPerHome] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        axios.get('/api/settings/whatsapp')
            .then(({ data }) => {
                const loaded = toNumbers(data);
                setListings(data.listings);
                setNumbers(loaded);
                setSaved(loaded);
                setPerHome(data.homes.length > 0);
            })
            .catch((error) => toast.error(errorMessage(error, 'Could not load the WhatsApp number')));
    }, []);

    // Unticking goes back to one number for every home
    const homes = perHome ? numbers.homes : {};
    const dirty = saved !== null && (
        numbers.shared !== saved.shared || listings.some(({ id }) => (homes[id] ?? '') !== (saved.homes[id] ?? ''))
    );
    useUnsavedChangesWarning(dirty && !isSaving);

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        setIsSaving(true);
        try {
            const { data } = await axios.put('/api/settings/whatsapp', {
                number: numbers.shared,
                homes: Object.entries(homes).map(([listingId, number]) => ({ listingId, number })),
            });
            const next = toNumbers(data);
            setNumbers(next);
            setSaved(next);
            toast.success(data.number || data.homes.length ? 'WhatsApp number saved' : 'WhatsApp button hidden');
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save. Try again."));
        } finally {
            setIsSaving(false);
        }
    };

    const disabled = saved === null || isSaving;

    return (
        <form onSubmit={save} className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5" aria-labelledby="whatsapp-heading">
            <div>
                <h2 id="whatsapp-heading" className="text-lg font-bold text-ink">WhatsApp</h2>
                <p className="text-sm text-slate-600">Guests can message this number with questions. Leave it empty to hide the button.</p>
            </div>
            <div>
                <label htmlFor="whatsapp-shared" className="mb-1.5 block text-sm font-semibold text-ink">Number</label>
                <input id="whatsapp-shared" type="tel" autoComplete="off" maxLength={30} value={numbers.shared} disabled={disabled}
                    onChange={(e) => setNumbers({ ...numbers, shared: e.target.value })} className={inputClass} />
            </div>
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold text-ink">
                <input type="checkbox" checked={perHome} disabled={disabled} onChange={(e) => setPerHome(e.target.checked)} className="h-5 w-5 accent-primary" />
                Use a different number for some homes
            </label>
            {perHome && listings.map(({ id, title }) => (
                <div key={id}>
                    <label htmlFor={`whatsapp-${id}`} className="mb-1.5 block text-sm font-semibold text-ink">{title}</label>
                    <input id={`whatsapp-${id}`} type="tel" autoComplete="off" maxLength={30} value={numbers.homes[id] ?? ''} disabled={disabled}
                        placeholder={numbers.shared.trim() ? `Same: ${numbers.shared.trim()}` : 'No button'}
                        onChange={(e) => setNumbers({ ...numbers, homes: { ...numbers.homes, [id]: e.target.value } })} className={inputClass} />
                </div>
            ))}
            <button type="submit" disabled={disabled || !dirty} className="press min-h-[48px] rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-60 sm:self-start">
                {isSaving ? 'Saving…' : 'Save'}
            </button>
        </form>
    );
};

export default WhatsAppNumbers;
