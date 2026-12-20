'use client';

import { useEffect, useRef, useState } from 'react';
import { IconType } from 'react-icons';
import { IoChevronForward, IoClose } from 'react-icons/io5';

import { useScrollLock } from '@/app/hooks/useScrollLock';

interface InfoDialogBoxProps {
    id: string;
    icon: IconType;
    title: string;
    summary: string;
    children: React.ReactNode;
}

// A small box with a one-line summary; the full text opens in a dialog
const InfoDialogBox: React.FC<InfoDialogBoxProps> = ({ id, icon: Icon, title, summary, children }) => {
    const [open, setOpen] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);
    useScrollLock(open);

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
                className="flex h-full w-full items-center gap-4 rounded-2xl border border-line bg-white p-4 text-left transition hover:border-primary/40 hover:bg-band focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
            >
                <Icon size={24} className="shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{title}</span>
                    <span className="line-clamp-2 block text-sm text-slate-600">{summary}</span>
                </span>
                <IoChevronForward size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
            </button>

            <dialog
                ref={dialogRef}
                aria-labelledby={`${id}-title`}
                onClose={() => setOpen(false)}
                onClick={(e) => { if (e.target === dialogRef.current) setOpen(false); }}
                className="m-auto max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain w-[min(32rem,calc(100vw-2rem))] rounded-2xl p-0 shadow-2xl backdrop:bg-ink/50"
            >
                <div className="p-6">
                    <div className="flex items-start justify-between gap-4">
                        <h2 id={`${id}-title`} className="text-xl font-bold text-ink">{title}</h2>
                        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-m-2 rounded-full p-2 text-slate-600 hover:bg-band">
                            <IoClose size={22} aria-hidden="true" />
                        </button>
                    </div>
                    {children}
                </div>
            </dialog>
        </>
    );
};

export default InfoDialogBox;
