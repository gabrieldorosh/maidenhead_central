interface EditableListProps<Item> {
    label: string;
    empty: string;
    items: Item[];
    name: (item: Item) => string;
    details: (item: Item) => string;
    onEdit: (item: Item) => void;
    onRemove: (item: Item, row: HTMLElement | null) => void;
    disabled: boolean;
}

// Saved entries, each with Edit and Remove
function EditableList<Item extends { id: string }>({ label, empty, items, name, details, onEdit, onRemove, disabled }: EditableListProps<Item>) {
    if (items.length === 0) return <p className="mt-4 rounded-xl bg-band px-4 py-3 text-sm text-slate-600">{empty}</p>;

    const button = 'min-h-[44px] rounded-lg px-3 text-sm font-semibold disabled:opacity-50';
    return (
        <ul className="mt-4 divide-y divide-line rounded-xl border border-line" aria-label={label}>
            {items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div>
                        <p className="font-semibold text-ink">{name(item)}</p>
                        <p className="text-sm text-slate-600">{details(item)}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                        <button type="button" disabled={disabled} onClick={() => onEdit(item)} aria-label={`Edit ${name(item)}`}
                            className={`${button} text-primary hover:bg-band`}>
                            Edit
                        </button>
                        <button type="button" disabled={disabled} onClick={(e) => onRemove(item, e.currentTarget.closest('li'))} aria-label={`Remove ${name(item)}`}
                            className={`${button} text-red-700 hover:bg-red-50`}>
                            Remove
                        </button>
                    </div>
                </li>
            ))}
        </ul>
    );
}

export default EditableList;
