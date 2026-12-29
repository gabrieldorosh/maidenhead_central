'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { collapseRow } from '@/app/libs/collapseRow';
import { ListingDiscount, describeDiscount } from '@/app/libs/discounts';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

type Kind = 'percent' | 'amount';
const emptyForm = { label: '', kind: 'percent' as Kind, value: '', minNights: '', startDate: '', endDate: '' };
// Quick starts for the usual length-of-stay discounts; the host can change the numbers
const presets = [
    { name: 'Weekly', form: { ...emptyForm, label: 'Weekly stay', value: '8', minNights: '7' } },
    { name: 'Monthly', form: { ...emptyForm, label: 'Monthly stay', value: '20', minNights: '28' } },
];

interface DiscountsManagerProps {
    listingId: string;
    discounts: ListingDiscount[];
}

// Special offers for one home (e.g. 10% off a week, £50 off in January).
// They show as separate lines on the price and come off before the 5%
// direct booking discount. Offers don't stack: a stay gets the one that
// takes the most off. Saved straight away.
const DiscountsManager: React.FC<DiscountsManagerProps> = ({ listingId, discounts: initial }) => {
    const router = useRouter();
    const [discounts, setDiscounts] = useState<ListingDiscount[]>(initial);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const startEdit = (discount: ListingDiscount) => {
        setEditingId(discount.id);
        setForm({
            label: discount.label,
            kind: discount.percent ? 'percent' : 'amount',
            value: String(discount.percent ?? discount.amount ?? ''),
            minNights: discount.minNights ? String(discount.minNights) : '',
            startDate: discount.startDate ?? '',
            endDate: discount.endDate ?? '',
        });
        document.getElementById(`discount-form-${listingId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    const cancelEdit = () => {
        setEditingId(null);
        setForm(emptyForm);
    };

    const update = (field: keyof typeof emptyForm) =>
        (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setForm((current) => ({ ...current, [field]: event.target.value }));

    // `removed` is the row being taken out, which closes up first
    const save = async (next: unknown[], done: string, removed?: HTMLElement | null) => {
        setSaving(true);
        try {
            const { data } = await axios.patch(`/api/listings/${listingId}`, { discounts: next });
            toast.success(done);
            await collapseRow(removed);
            setDiscounts(data.discounts ?? []);
            router.refresh();
            return true;
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the discounts. Try again.");
            return false;
        } finally {
            setSaving(false);
        }
    };

    const add = async (event: React.FormEvent) => {
        event.preventDefault();
        const discount = {
            ...(editingId ? { id: editingId } : {}),
            label: form.label,
            percent: form.kind === 'percent' ? form.value : null,
            amount: form.kind === 'amount' ? form.value : null,
            minNights: form.minNights,
            startDate: form.startDate,
            endDate: form.endDate,
        };
        const next = editingId ? discounts.map((d) => (d.id === editingId ? discount : d)) : [...discounts, discount];
        if (await save(next, editingId ? 'Discount updated' : 'Discount added')) cancelEdit();
    };

    return (
        <div>
            {discounts.length === 0 ? (
                <p className="mt-4 rounded-xl bg-band px-4 py-3 text-sm text-slate-600">No discounts yet.</p>
            ) : (
                <ul className="mt-4 divide-y divide-line rounded-xl border border-line" aria-label="Discounts">
                    {discounts.map((discount) => (
                        <li key={discount.id} className="flex items-center justify-between gap-3 px-4 py-3">
                            <div>
                                <p className="font-semibold text-ink">{discount.label}</p>
                                <p className="text-sm text-slate-600">{describeDiscount(discount)}</p>
                            </div>
                            <div className="flex shrink-0 gap-1">
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => startEdit(discount)}
                                    aria-label={`Edit ${discount.label}`}
                                    className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-primary hover:bg-band disabled:opacity-50"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={(e) => save(discounts.filter((d) => d.id !== discount.id), 'Discount removed', e.currentTarget.closest('li')).then((ok) => ok && editingId === discount.id && cancelEdit())}
                                    aria-label={`Remove ${discount.label}`}
                                    className="min-h-[44px] rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                    Remove
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            <form id={`discount-form-${listingId}`} onSubmit={add} className="mt-5 flex flex-col gap-4" aria-label={editingId ? 'Edit discount' : 'Add a discount'}>
                <h3 className="font-bold text-ink">{editingId ? `Edit "${discounts.find((d) => d.id === editingId)?.label ?? ''}"` : 'Add a discount'}</h3>
                {!editingId && (
                    <div className="-mt-1 flex flex-wrap items-center gap-2 text-sm">
                        <span className="text-slate-600">Start from:</span>
                        {presets.map((preset) => (
                            <button
                                key={preset.name}
                                type="button"
                                disabled={saving}
                                onClick={() => setForm(preset.form)}
                                className="press min-h-[40px] rounded-lg border border-line px-3 font-semibold text-ink transition hover:bg-band disabled:opacity-50"
                            >
                                {preset.name} discount
                            </button>
                        ))}
                    </div>
                )}
                <p className="-mt-1 text-sm text-slate-600">Discounts don&apos;t add together. A stay gets the one that saves the guest most.</p>
                <label className="block text-sm">
                    <span className="mb-1.5 block font-semibold text-ink">Name guests see</span>
                    <input required maxLength={40} value={form.label} onChange={update('label')} placeholder="e.g. Week-long stay" disabled={saving} className={inputClass} />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Type</span>
                        <select value={form.kind} onChange={update('kind')} disabled={saving} className={inputClass}>
                            <option value="percent">Percentage off</option>
                            <option value="amount">Amount off the stay (£)</option>
                        </select>
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">{form.kind === 'percent' ? 'Percentage' : 'Amount (£)'}</span>
                        <input required type="number" inputMode="decimal" min={0.01} max={form.kind === 'percent' ? 80 : undefined} step="0.01" value={form.value} onChange={update('value')} disabled={saving} className={inputClass} />
                    </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Minimum nights <span className="font-normal text-slate-500">(optional)</span></span>
                        <input type="number" inputMode="numeric" min={1} step={1} value={form.minNights} onChange={update('minNights')} disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Check-in from <span className="font-normal text-slate-500">(optional)</span></span>
                        <input type="date" value={form.startDate} onChange={update('startDate')} disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Check-in until <span className="font-normal text-slate-500">(optional)</span></span>
                        <input type="date" value={form.endDate} onChange={update('endDate')} disabled={saving} className={inputClass} />
                    </label>
                </div>
                <div className="flex gap-2">
                    <Button small type="submit" label={saving ? 'Saving...' : editingId ? 'Save discount' : 'Add discount'} disabled={saving} />
                    {editingId && <Button small outline label="Cancel" onClick={cancelEdit} disabled={saving} />}
                </div>
            </form>
        </div>
    );
};

export default DiscountsManager;
