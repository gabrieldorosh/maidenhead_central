'use client';

import Button from './Button';
import EditableList from './EditableList';
import { useListEditor } from '@/app/hooks/useListEditor';
import { ListingDiscount, describeDiscount } from '@/app/libs/discounts';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const emptyForm = { label: '', kind: 'percent', value: '', minNights: '', startDate: '', endDate: '', dates: 'check-in' };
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
// takes the most off, or the best one for each night when an offer is only
// for certain nights. Saved straight away.
const DiscountsManager: React.FC<DiscountsManagerProps> = ({ listingId, discounts: initial }) => {
    const { items, form, setForm, formId, editing, saving, startEdit, cancelEdit, update, remove, submit } = useListEditor({
        listingId, initial, emptyForm,
        field: 'discounts',
        word: 'discount',
        toForm: (discount: ListingDiscount) => ({
            label: discount.label,
            kind: discount.percent ? 'percent' : 'amount',
            value: String(discount.percent ?? discount.amount ?? ''),
            minNights: String(discount.minNights || ''),
            startDate: discount.startDate ?? '',
            endDate: discount.endDate ?? '',
            dates: discount.onNights ? 'nights' : 'check-in',
        }),
        fromForm: ({ kind, value, dates, ...rest }) => ({
            ...rest,
            onNights: kind === 'percent' && dates === 'nights',
            percent: kind === 'percent' ? value : null,
            amount: kind === 'amount' ? value : null,
        }),
    });

    const onNights = form.kind === 'percent' && form.dates === 'nights';

    return (
        <div>
            <EditableList
                label="Discounts" empty="No discounts yet." items={items}
                name={(discount) => discount.label} details={describeDiscount}
                onEdit={startEdit} onRemove={remove} disabled={saving}
            />

            <form id={formId} onSubmit={submit} className="mt-5 flex flex-col gap-4" aria-label={editing ? 'Edit discount' : 'Add a discount'}>
                <h3 className="font-bold text-ink">{editing ? `Edit "${editing.label}"` : 'Add a discount'}</h3>
                {!editing && (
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
                {form.kind === 'percent' && (
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">What it covers</span>
                        <select value={form.dates} onChange={update('dates')} disabled={saving} className={inputClass}>
                            <option value="check-in">The whole stay</option>
                            <option value="nights">Certain nights only</option>
                        </select>
                    </label>
                )}
                <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Minimum nights <span className="font-normal text-slate-500">(optional)</span></span>
                        <input type="number" inputMode="numeric" min={1} step={1} value={form.minNights} onChange={update('minNights')} disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">{onNights ? 'First night' : <>Check-in from <span className="font-normal text-slate-500">(optional)</span></>}</span>
                        <input type="date" required={onNights} value={form.startDate} onChange={update('startDate')} disabled={saving} className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">{onNights ? 'Last night' : <>Check-in until <span className="font-normal text-slate-500">(optional)</span></>}</span>
                        <input type="date" required={onNights} value={form.endDate} onChange={update('endDate')} disabled={saving} className={inputClass} />
                    </label>
                </div>
                <div className="flex gap-2">
                    <Button small type="submit" label={saving ? 'Saving...' : editing ? 'Save discount' : 'Add discount'} disabled={saving} />
                    {editing && <Button small outline label="Cancel" onClick={cancelEdit} disabled={saving} />}
                </div>
            </form>
        </div>
    );
};

export default DiscountsManager;
