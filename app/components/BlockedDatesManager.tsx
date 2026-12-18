'use client';

import { formatPounds } from '@/app/libs/money';
import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { stayDates } from './account/StayRow';

type Entry = {
    id: string;
    source: 'manual' | 'blocked';
    startDate: string;
    endDate: string;
    totalPrice: number;
    guestName: string | null;
    note: string | null;
};

type Kind = Entry['source'];

const inputClass = 'w-full min-h-[48px] rounded-xl border border-line bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const emptyForm = { startDate: '', endDate: '', guestName: '', totalPrice: '', note: '' };

interface BlockedDatesManagerProps {
    listingId: string;
}

const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

// Close dates by hand (#46) or record a booking taken by phone or email (#49).
// Both block the dates on the website and in the calendar exported to Airbnb.
const BlockedDatesManager: React.FC<BlockedDatesManagerProps> = ({ listingId }) => {
    const router = useRouter();
    const [entries, setEntries] = useState<Entry[]>([]);
    const [kind, setKind] = useState<Kind>('blocked');
    const [form, setForm] = useState(emptyForm);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [removingId, setRemovingId] = useState('');

    const fetchEntries = useCallback(
        () => axios.get<Entry[]>(`/api/listings/${listingId}/blocked-dates`).then(({ data }) => data),
        [listingId]
    );

    useEffect(() => {
        let cancelled = false;
        fetchEntries()
            .then((data) => !cancelled && setEntries(data))
            .catch(() => toast.error("Couldn't load blocked dates"))
            .finally(() => !cancelled && setIsLoading(false));
        return () => { cancelled = true; };
    }, [fetchEntries]);

    const update = (field: keyof typeof emptyForm) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setForm((current) => ({ ...current, [field]: event.target.value }));

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (isSaving) return;
        setIsSaving(true);
        try {
            await axios.post(`/api/listings/${listingId}/blocked-dates`, { kind, ...form });
            toast.success(kind === 'blocked' ? 'Dates blocked' : 'Booking added');
            setForm(emptyForm);
            setEntries(await fetchEntries());
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save those dates. Try again."));
        } finally {
            setIsSaving(false);
        }
    };

    const remove = async (entry: Entry) => {
        setRemovingId(entry.id);
        try {
            await axios.delete(`/api/listings/${listingId}/blocked-dates/${entry.id}`);
            toast.success(entry.source === 'blocked' ? 'Dates opened up again' : 'Booking removed');
            setEntries((current) => current.filter((e) => e.id !== entry.id));
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't remove that. Try again."));
        } finally {
            setRemovingId('');
        }
    };

    const disabled = isLoading || isSaving;
    const tab = (value: Kind, label: string) => (
        <button
            type="button"
            role="radio"
            aria-checked={kind === value}
            onClick={() => setKind(value)}
            className={`min-h-[44px] flex-1 rounded-lg px-4 text-sm font-semibold transition ${kind === value ? 'bg-white text-primary shadow-sm' : 'text-slate-600 hover:text-ink'}`}
        >
            {label}
        </button>
    );

    return (
        <div className="space-y-5 rounded-2xl border border-line bg-white p-5 md:p-6">
            <div>
                <h2 className="mb-1 text-xl font-bold text-ink">Block dates</h2>
                <p className="text-sm text-slate-600">
                    Close dates for maintenance or your own use, or add a booking you took by phone or email.
                    Guests can&apos;t book these dates here, and they close on Airbnb at its next calendar sync.
                </p>
            </div>

            <form onSubmit={save} className="space-y-4">
                <div role="radiogroup" aria-label="What are you adding?" className="flex gap-1 rounded-xl bg-band p-1 sm:max-w-md">
                    {tab('blocked', 'Block dates')}
                    {tab('manual', 'Add a booking')}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">{kind === 'blocked' ? 'First night' : 'Check-in'}</span>
                        <input type="date" required value={form.startDate} onChange={update('startDate')} disabled={disabled} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">{kind === 'blocked' ? 'Open again on' : 'Check-out'}</span>
                        <input type="date" required value={form.endDate} min={form.startDate || undefined} onChange={update('endDate')} disabled={disabled} className={inputClass} />
                    </label>
                </div>

                {kind === 'manual' && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm">
                            <span className="mb-1.5 block font-semibold text-ink">Guest name</span>
                            <input required maxLength={100} value={form.guestName} onChange={update('guestName')} disabled={disabled} className={inputClass} />
                        </label>
                        <label className="block text-sm">
                            <span className="mb-1.5 block font-semibold text-ink">Total price (£, optional)</span>
                            <input type="number" inputMode="decimal" min={0} step="0.01" value={form.totalPrice} onChange={update('totalPrice')} disabled={disabled} className={inputClass} />
                        </label>
                    </div>
                )}

                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Note (optional, only admins see it)</span>
                    <input maxLength={500} value={form.note} onChange={update('note')}
                        placeholder={kind === 'blocked' ? 'Boiler service' : 'Paid by bank transfer'}
                        disabled={disabled} className={inputClass} />
                </label>

                <div className="sm:max-w-xs">
                    <Button small type="submit" label={isSaving ? 'Saving…' : kind === 'blocked' ? 'Block these dates' : 'Add booking'} disabled={disabled} />
                </div>
            </form>

            <div>
                <h3 className="mb-2 text-base font-bold text-ink">Upcoming</h3>
                {isLoading ? (
                    <p className="text-sm text-slate-600">Loading…</p>
                ) : entries.length === 0 ? (
                    <p className="text-sm text-slate-600">Nothing blocked or added by hand.</p>
                ) : (
                    <ul className="divide-y divide-line rounded-xl border border-line">
                        {entries.map((entry) => {
                            const { label, nights } = stayDates(entry);
                            return (
                                <li key={entry.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-ink">
                                            {entry.source === 'blocked' ? 'Blocked' : entry.guestName}
                                            <span className="font-normal text-slate-600"> · {nights} night{nights === 1 ? '' : 's'}</span>
                                            {entry.source === 'manual' && entry.totalPrice > 0 && (
                                                <span className="font-normal text-slate-600"> · {formatPounds(entry.totalPrice)}</span>
                                            )}
                                        </p>
                                        <p className="text-sm text-slate-700">{label}</p>
                                        {entry.note && <p className="text-sm text-slate-600">{entry.note}</p>}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => remove(entry)}
                                        disabled={removingId === entry.id}
                                        className="min-h-[44px] shrink-0 rounded-xl border border-line px-4 text-sm font-semibold text-slate-700 transition hover:bg-band disabled:opacity-60"
                                    >
                                        {entry.source === 'blocked' ? 'Unblock' : 'Remove'}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default BlockedDatesManager;
