'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { IoChevronForward, IoClose, IoShieldCheckmarkOutline } from 'react-icons/io5';

import { CANCELLATION_POLICY_LINES, CANCELLATION_POLICY_SHORT } from '@/app/libs/cancellation';

// Small box next to the house rules; the full policy opens in a dialog
const CancellationPolicyBox = () => {
    const [open, setOpen] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <>
            <button
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                className="flex w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-primary/40 hover:bg-band focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
            >
                <IoShieldCheckmarkOutline size={24} className="shrink-0 text-primary" aria-hidden="true" />
                <span className="flex-1">
                    <span className="block font-semibold text-ink">Cancellation policy</span>
                    <span className="block text-sm text-slate-600">{CANCELLATION_POLICY_SHORT}</span>
                </span>
                <IoChevronForward size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
            </button>

            <dialog
                ref={dialogRef}
                aria-labelledby="cancellation-title"
                onClose={() => setOpen(false)}
                onClick={(e) => { if (e.target === dialogRef.current) setOpen(false); }}
                className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-ink/50"
            >
                <div className="p-6">
                    <div className="flex items-start justify-between gap-4">
                        <h2 id="cancellation-title" className="text-xl font-bold text-ink">Cancellation policy</h2>
                        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-m-2 rounded-full p-2 text-slate-600 hover:bg-band">
                            <IoClose size={22} aria-hidden="true" />
                        </button>
                    </div>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-700">
                        {CANCELLATION_POLICY_LINES.map((line) => <li key={line}>{line}</li>)}
                    </ul>
                    <p className="mt-4 text-sm text-slate-600">
                        Days are counted to your check-in date. Full details are in our{' '}
                        <Link href="/terms" className="font-semibold text-primary underline">booking terms</Link>.
                    </p>
                </div>
            </dialog>
        </>
    );
};

export default CancellationPolicyBox;
