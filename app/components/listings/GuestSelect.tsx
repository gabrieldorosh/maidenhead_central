'use client';

import { PiCaretDownBold } from 'react-icons/pi';

export const GUEST_SELECT_ID = 'stay-guests';

interface GuestSelectProps {
    value: number | null;
    max: number;
    onChange: (guests: number | null) => void;
}

// How many are coming, in the booking box. Starts empty rather than at a
// guess, so a large group never sees a small group's total.
const GuestSelect: React.FC<GuestSelectProps> = ({ value, max, onChange }) => (
    <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3">
        <label htmlFor={GUEST_SELECT_ID} className="font-semibold text-ink">Guests</label>
        <span className="relative">
            <select
                id={GUEST_SELECT_ID}
                value={value ?? ''}
                onChange={(e) => onChange(Number(e.target.value) || null)}
                className="min-h-[44px] rounded-xl border border-field bg-white pl-3 pr-9 appearance-none text-ink outline-none focus:border-primary"
            >
                <option value="" disabled>How many?</option>
                {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n} guest{n === 1 ? '' : 's'}</option>
                ))}
            </select>
            <PiCaretDownBold aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        </span>
    </div>
);

export default GuestSelect;
