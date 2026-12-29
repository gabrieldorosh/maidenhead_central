'use client';

import { collapseRow } from '@/app/libs/collapseRow';
import { formatPounds } from '@/app/libs/money';
import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import SlidingMark from './SlidingMark';
import { stayDates } from './account/StayRow';

type Entry = {
    id: string;
    source: 'manual' | 'blocked';
    startDate: string;
    endDate: string;
    totalPrice: number;
    guestName: string | null;
    note: string | null;
    websiteOnly?: boolean | null;
};

type Kind = Entry['source'];

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

// Stay dates are stored as midnight UTC; round in case an old one is a little off
const DAY_MS = 24 * 60 * 60 * 1000;
const dayInput = (value: string) => new Date(Math.round(new Date(value).getTime() / DAY_MS) * DAY_MS).toISOString().slice(0, 10);

const emptyForm = { startDate: '', endDate: '', guestName: '', totalPrice: '', note: '', websiteOnly: false };

interface BlockedDatesManagerProps {
    listingId: string;
}

const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

// Close dates by hand (#46) or record a booking taken by phone or email (#49).
// Both close the dates on the website and in the calendar exported to Airbnb,
// unless the block is for this website only.
const BlockedDatesManager: React.FC<BlockedDatesManagerProps> = ({ listingId }) => {
    const router = useRouter();
    const [entries, setEntries] = useState<Entry[]>([]);
    const [kind, setKind] = useState<Kind>('blocked');
    const [form, setForm] = useState(emptyForm);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [removingId, setRemovingId] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);

    const startEdit = (entry: Entry) => {
        setEditingId(entry.id);
        setKind(entry.source);
        setForm({
            startDate: dayInput(entry.startDate),
            endDate: dayInput(entry.endDate),
            guestName: entry.guestName ?? '',
            totalPrice: entry.source === 'manual' && entry.totalPrice > 0 ? String(entry.totalPrice) : '',
            note: entry.note ?? '',
            websiteOnly: entry.websiteOnly === true,
        });
        document.getElementById(`blocked-form-${listingId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const cancelEdit = () => {
        setEditingId(null);
        setForm(emptyForm);
    };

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

    const update = (field: Exclude<keyof typeof emptyForm, 'websiteOnly'>) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setForm((current) => ({ ...current, [field]: event.target.value }));

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (isSaving) return;
        setIsSaving(true);
        try {
            if (editingId) {
                await axios.patch(`/api/listings/${listingId}/blocked-dates/${editingId}`, { kind, ...form });
                toast.success(kind === 'blocked' ? 'Blocked dates updated' : 'Booking updated');
            } else {
                await axios.post(`/api/listings/${listingId}/blocked-dates`, { kind, ...form });
                toast.success(kind === 'blocked' ? 'Dates blocked' : 'Booking added');
            }
            setEditingId(null);
            setForm(emptyForm);
            setEntries(await fetchEntries());
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save those dates. Try again."));
        } finally {
            setIsSaving(false);
        }
    };

    const remove = async (entry: Entry, row: HTMLElement | null) => {
        setRemovingId(entry.id);
        try {
            await axios.delete(`/api/listings/${listingId}/blocked-dates/${entry.id}`);
            toast.success(entry.source === 'blocked' ? 'Dates opened up again' : 'Booking removed');
            await collapseRow(row);
            setEntries((current) => current.filter((e) => e.id !== entry.id));
            if (editingId === entry.id) cancelEdit();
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
            className={`relative min-h-[44px] flex-1 rounded-lg px-4 text-sm font-semibold transition-colors ${kind === value ? 'bg-white text-primary shadow-sm group-data-[sliding]:bg-transparent group-data-[sliding]:shadow-none' : 'text-slate-600 hover:text-ink'}`}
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
                    Guests can&apos;t book these dates here, and they close on Airbnb at its next calendar sync, unless you block them on this website only.
                </p>
            </div>

            <form id={`blocked-form-${listingId}`} onSubmit={save} className="space-y-4" aria-label={editingId ? 'Edit blocked dates' : 'Block dates or add a booking'}>
                {editingId && <p className="font-semibold text-ink">Editing {kind === 'blocked' ? 'blocked dates' : 'a booking'}</p>}
                <div role="radiogroup" aria-label="What are you adding?" className="group relative flex gap-1 rounded-xl bg-band p-1 sm:max-w-md">
                    <SlidingMark className="inset-y-1 rounded-lg bg-white shadow-sm" />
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

                {kind === 'blocked' && (
                    <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink">
                        <input
                            type="checkbox" checked={form.websiteOnly} disabled={disabled}
                            onChange={(event) => setForm((current) => ({ ...current, websiteOnly: event.target.checked }))}
                            className="h-5 w-5 shrink-0 accent-primary"
                        />
                        Only block on this website, and leave Airbnb open
                    </label>
                )}

                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Note (optional, only admins see it)</span>
                    <input maxLength={500} value={form.note} onChange={update('note')}
                        placeholder={kind === 'blocked' ? 'Boiler service' : 'Paid by bank transfer'}
                        disabled={disabled} className={inputClass} />
                </label>

                <div className="flex gap-2 sm:max-w-md">
                    <Button
                        small type="submit" disabled={disabled}
                        label={isSaving ? 'Saving…' : editingId ? (kind === 'blocked' ? 'Update blocked dates' : 'Update booking') : kind === 'blocked' ? 'Block these dates' : 'Add booking'}
                    />
                    {editingId && <Button small outline label="Cancel" onClick={cancelEdit} disabled={isSaving} />}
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
                                            {entry.source === 'blocked' ? (entry.websiteOnly ? 'Blocked on this website only' : 'Blocked') : entry.guestName}
                                            <span className="font-normal text-slate-600"> · {nights} night{nights === 1 ? '' : 's'}</span>
                                            {entry.source === 'manual' && entry.totalPrice > 0 && (
                                                <span className="font-normal text-slate-600"> · {formatPounds(entry.totalPrice)}</span>
                                            )}
                                        </p>
                                        <p className="text-sm text-slate-700">{label}</p>
                                        {entry.note && <p className="text-sm text-slate-600">{entry.note}</p>}
                                    </div>
                                    <div className="flex shrink-0 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(entry)}
                                            aria-label={`Edit ${entry.source === 'blocked' ? 'blocked dates' : entry.guestName ?? 'booking'}, ${label}`}
                                            className="press min-h-[44px] rounded-xl border border-line px-4 text-sm font-semibold text-slate-700 transition hover:bg-band"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => remove(entry, e.currentTarget.closest('li'))}
                                            disabled={removingId === entry.id}
                                            className="press min-h-[44px] rounded-xl border border-line px-4 text-sm font-semibold text-slate-700 transition hover:bg-band disabled:opacity-60"
                                        >
                                            {entry.source === 'blocked' ? 'Unblock' : 'Remove'}
                                        </button>
                                    </div>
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
