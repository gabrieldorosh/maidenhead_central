'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { ListingExtra, extraPriceLabel } from '@/app/libs/extras';
import { formatPounds } from '@/app/libs/money';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-line bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';
const emptyForm = { name: '', price: '', per: 'stay' };

interface ExtrasManagerProps {
    listingId: string;
    extras: ListingExtra[];
}

// Extras for one home, ticked by guests in the booking form. Saved straight away.
const ExtrasManager: React.FC<ExtrasManagerProps> = ({ listingId, extras: initial }) => {
    const router = useRouter();
    const [extras, setExtras] = useState<ListingExtra[]>(initial);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    const update = (field: keyof typeof emptyForm) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setForm((current) => ({ ...current, [field]: event.target.value }));

    const save = async (next: unknown[], done: string) => {
        setSaving(true);
        try {
            const { data } = await axios.patch(`/api/listings/${listingId}`, { extras: next });
            setExtras(data.extras ?? []);
            toast.success(done);
            router.refresh();
            return true;
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the extras. Try again.");
            return false;
        } finally {
            setSaving(false);
        }
    };

    const add = async (event: React.FormEvent) => {
        event.preventDefault();
        if (await save([...extras, form], 'Extra added')) setForm(emptyForm);
    };

    return (
        <div>
            {extras.length === 0 ? (
                <p className="mt-4 rounded-xl bg-band px-4 py-3 text-sm text-slate-600">No extras yet.</p>
            ) : (
                <ul className="mt-4 divide-y divide-line rounded-xl border border-line" aria-label="Extras">
                    {extras.map((extra) => (
                        <li key={extra.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div>
                                <p className="font-semibold text-ink">{extra.name}</p>
                                <p className="text-sm text-slate-600">{extraPriceLabel(extra, formatPounds)}</p>
                            </div>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => save(extras.filter((e) => e.id !== extra.id), 'Extra removed')}
                                className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                                Remove
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <form onSubmit={add} className="mt-5 flex flex-col gap-4" aria-label="Add an extra">
                <h3 className="font-bold text-ink">Add an extra</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Name</span>
                        <input required maxLength={40} value={form.name} onChange={update('name')} placeholder="e.g. Cot" disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Price (£)</span>
                        <input required type="number" inputMode="decimal" min={0} step="0.01" value={form.price} onChange={update('price')} disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Charged</span>
                        <select value={form.per} onChange={update('per')} disabled={saving} className={inputClass}>
                            <option value="stay">Once per stay</option>
                            <option value="night">Every night</option>
                        </select>
                    </label>
                </div>
                <div>
                    <Button small type="submit" label={saving ? 'Saving...' : 'Add extra'} disabled={saving} />
                </div>
            </form>
        </div>
    );
};

export default ExtrasManager;
