'use client';

import Button from './Button';
import EditableList from './EditableList';
import { useListEditor } from '@/app/hooks/useListEditor';
import { ListingExtra, extraPriceLabel } from '@/app/libs/extras';
import { formatPounds } from '@/app/libs/money';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';
const emptyForm = { name: '', price: '', per: 'stay' };

interface ExtrasManagerProps {
    listingId: string;
    extras: ListingExtra[];
}

// Extras for one home, ticked by guests in the booking form. Saved straight away.
const ExtrasManager: React.FC<ExtrasManagerProps> = ({ listingId, extras: initial }) => {
    const { items, form, formId, editing, saving, startEdit, cancelEdit, update, remove, submit } = useListEditor({
        listingId, initial, emptyForm,
        field: 'extras',
        word: 'extra',
        toForm: (extra: ListingExtra) => ({ name: extra.name, price: String(extra.price), per: extra.per === 'night' ? 'night' : 'stay' }),
        fromForm: (values) => values,
    });

    return (
        <div>
            <EditableList
                label="Extras" empty="No extras yet." items={items}
                name={(extra) => extra.name} details={(extra) => extraPriceLabel(extra, formatPounds)}
                onEdit={startEdit} onRemove={remove} disabled={saving}
            />

            <form id={formId} onSubmit={submit} className="mt-5 flex flex-col gap-4" aria-label={editing ? 'Edit extra' : 'Add an extra'}>
                <h3 className="font-bold text-ink">{editing ? `Edit "${editing.name}"` : 'Add an extra'}</h3>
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
                <div className="flex gap-2">
                    <Button small type="submit" label={saving ? 'Saving...' : editing ? 'Save extra' : 'Add extra'} disabled={saving} />
                    {editing && <Button small outline label="Cancel" onClick={cancelEdit} disabled={saving} />}
                </div>
            </form>
        </div>
    );
};

export default ExtrasManager;
