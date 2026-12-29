import { useState } from 'react';

import { collapseRow } from '@/app/libs/collapseRow';
import { useSaveListing } from './useSaveListing';

interface ListEditorOptions<Item, Form> {
    listingId: string;
    field: 'extras' | 'discounts';
    word: 'extra' | 'discount';
    initial: Item[];
    emptyForm: Form;
    toForm: (item: Item) => Form;
    fromForm: (form: Form) => object;
}

/**
 * A home's list of extras or discounts, with one form that adds a new one or
 * changes the one being edited. Every change saves straight away.
 */
export function useListEditor<Item extends { id: string }, Form extends object>({
    listingId, field, word, initial, emptyForm, toForm, fromForm,
}: ListEditorOptions<Item, Form>) {
    const { save, saving } = useSaveListing(listingId);
    const [items, setItems] = useState(initial);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState<string | null>(null);
    const formId = `${word}-form-${listingId}`;

    const saveItems = (next: object[], did: string, removedRow?: HTMLElement | null) =>
        save({ [field]: next }, {
            done: `${word === 'extra' ? 'Extra' : 'Discount'} ${did}`,
            failed: `Couldn't save the ${field}. Try again.`,
            // A removed row closes up before the list changes
            onSaved: async (listing) => {
                await collapseRow(removedRow);
                setItems((listing[field] ?? []) as unknown as Item[]);
            },
        });

    const cancelEdit = () => {
        setEditingId(null);
        setForm(emptyForm);
    };

    return {
        items, form, setForm, formId, saving, cancelEdit,
        editing: items.find((item) => item.id === editingId),
        startEdit: (item: Item) => {
            setEditingId(item.id);
            setForm(toForm(item));
            document.getElementById(formId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        },
        update: (key: keyof Form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setForm((current) => ({ ...current, [key]: event.target.value })),
        remove: async (item: Item, row: HTMLElement | null) => {
            const removed = await saveItems(items.filter(({ id }) => id !== item.id), 'removed', row);
            if (removed && editingId === item.id) cancelEdit();
        },
        submit: async (event: React.FormEvent) => {
            event.preventDefault();
            const entry = fromForm(form);
            const saved = editingId
                ? await saveItems(items.map((item) => (item.id === editingId ? { ...entry, id: editingId } : item)), 'updated')
                : await saveItems([...items, entry], 'added');
            if (saved) cancelEdit();
        },
    };
}
