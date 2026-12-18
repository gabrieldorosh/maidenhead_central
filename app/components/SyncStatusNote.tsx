'use client';

import { describeSyncStatus, SyncStatusInput, SyncTone } from '@/app/libs/calendarSyncStatus';

const TONE_CLASS: Record<SyncTone, string> = {
    off: 'border-line bg-white text-slate-700',
    never: 'border-line bg-white text-slate-700',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    stale: 'border-amber-200 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-900',
};

// What the last Airbnb calendar sync did, or why it failed (#51)
const SyncStatusNote: React.FC<{ listing: SyncStatusInput }> = ({ listing }) => {
    const status = describeSyncStatus(listing);
    return (
        <div role={status.tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${TONE_CLASS[status.tone]}`}>
            <p className="font-semibold">{status.label}</p>
            <p className="mt-0.5">{status.detail}</p>
        </div>
    );
};

export default SyncStatusNote;
