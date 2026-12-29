'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { useUnsavedChangesWarning } from '@/app/hooks/useUnsavedChangesWarning';
import { HomeRoom, MAX_ACCESS_NOTES, MAX_ROOMS, MAX_ROOM_DETAILS, MAX_ROOM_NAME, ROOM_KINDS } from '@/app/libs/homeRooms';

const inputClass = 'w-full min-h-[48px] rounded-xl border border-field bg-white px-4 py-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';
const labelClass = 'mb-1.5 block font-semibold text-ink';

interface RoomsManagerProps {
    listingId: string;
    guestCount: number;
    rooms: HomeRoom[];
    madeUpBeds: number | null;
    accessNotes: string | null;
}

// Who sleeps where, how many beds are made up, and getting around the home
const RoomsManager: React.FC<RoomsManagerProps> = ({ listingId, guestCount, rooms, madeUpBeds, accessNotes }) => {
    const router = useRouter();
    const [form, setForm] = useState({ rooms, madeUpBeds: madeUpBeds ? String(madeUpBeds) : '', accessNotes: accessNotes ?? '' });
    const [saved, setSaved] = useState(form);
    const [saving, setSaving] = useState(false);

    const changed = JSON.stringify(form) !== JSON.stringify(saved);
    useUnsavedChangesWarning(changed && !saving);

    const setRoom = (index: number, change: Partial<HomeRoom>) =>
        setForm((current) => ({ ...current, rooms: current.rooms.map((room, i) => (i === index ? { ...room, ...change } : room)) }));
    const add = () =>
        setForm((current) => {
            const bedrooms = current.rooms.filter((room) => room.kind === 'bedroom').length;
            return { ...current, rooms: [...current.rooms, { kind: 'bedroom', name: `Bedroom ${bedrooms + 1}`, details: '', optional: false }] };
        });

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        try {
            const { data } = await axios.patch(`/api/listings/${listingId}`, form);
            const next = { rooms: data.rooms, madeUpBeds: data.madeUpBeds ? String(data.madeUpBeds) : '', accessNotes: data.accessNotes ?? '' };
            setForm(next);
            setSaved(next);
            toast.success('Rooms saved');
            router.refresh();
        } catch (error) {
            const message = axios.isAxiosError(error) ? error.response?.data?.error : null;
            toast.error(message || "Couldn't save the rooms. Try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={save} className="mt-4 flex flex-col gap-5" aria-label="Rooms and access">
            {form.rooms.length > 0 && (
                <ul className="divide-y divide-line rounded-xl border border-line" aria-label="Rooms">
                    {form.rooms.map((room, index) => (
                        // Rows only ever change in place, join the end or go, and hold no state of their own
                        <li key={index} className="p-4">
                            <fieldset disabled={saving} className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-[1fr_1fr_2fr]">
                                <legend className="sr-only">{room.name || `Room ${index + 1}`}</legend>
                                <label>
                                    <span className={labelClass}>Kind</span>
                                    <select value={room.kind} onChange={(e) => setRoom(index, { kind: e.target.value })} className={inputClass}>
                                        {ROOM_KINDS.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
                                    </select>
                                </label>
                                <label>
                                    <span className={labelClass}>Name</span>
                                    <input required maxLength={MAX_ROOM_NAME} value={room.name} onChange={(e) => setRoom(index, { name: e.target.value })} className={inputClass} />
                                </label>
                                <label className="col-span-2 sm:col-span-1">
                                    <span className={labelClass}>What&apos;s in it</span>
                                    <input maxLength={MAX_ROOM_DETAILS} value={room.details} onChange={(e) => setRoom(index, { details: e.target.value })}
                                        placeholder={room.kind === 'bathroom' ? 'e.g. Bath with a shower over it' : 'e.g. King bed, en-suite shower'} className={inputClass} />
                                </label>
                                <div className="flex items-center justify-between gap-3 col-span-2 sm:col-span-3">
                                    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-ink">
                                        <input type="checkbox" checked={room.optional} onChange={(e) => setRoom(index, { optional: e.target.checked })} className="h-5 w-5 shrink-0 accent-primary" />
                                        Costs extra
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => setForm((current) => ({ ...current, rooms: current.rooms.filter((_, i) => i !== index) }))}
                                        aria-label={`Remove ${room.name || `room ${index + 1}`}`}
                                        className="min-h-[44px] rounded-lg px-3 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </fieldset>
                        </li>
                    ))}
                </ul>
            )}
            <div className="sm:max-w-[12rem]">
                <Button small outline label="Add a room" onClick={add} disabled={saving || form.rooms.length >= MAX_ROOMS} />
            </div>
            <p className="-mt-2 text-sm text-slate-600">
                For a room that costs extra, add it under Extras too, with the same name. Its price then shows next to the room, and guests can tick it when they book.
            </p>

            <label className="block text-sm">
                <span className={labelClass}>Guests who get a made-up bed</span>
                <span className="mb-1.5 block text-slate-600">
                    Only if it&apos;s fewer than the maximum of {guestCount}. The page then says the others sleep on a sofa bed and bring their own bedding.
                </span>
                <input type="number" inputMode="numeric" min={1} step={1} value={form.madeUpBeds} disabled={saving}
                    onChange={(e) => setForm((current) => ({ ...current, madeUpBeds: e.target.value }))} className={`${inputClass} sm:max-w-[12rem]`} />
            </label>

            <label className="block text-sm">
                <span className={labelClass}>Access</span>
                <span className="mb-1.5 block text-slate-600">Steps, ramps and rooms on the ground floor. One point per line.</span>
                <textarea rows={4} maxLength={MAX_ACCESS_NOTES} value={form.accessNotes} disabled={saving}
                    onChange={(e) => setForm((current) => ({ ...current, accessNotes: e.target.value }))} className={inputClass} />
            </label>

            <div className="sm:max-w-[12rem]">
                <Button small type="submit" label={saving ? 'Saving...' : 'Save rooms'} disabled={saving || !changed} />
            </div>
        </form>
    );
};

export default RoomsManager;
