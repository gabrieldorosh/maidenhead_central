'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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

const CLOSE_MS = 240;

// A small box with a one-line summary; the full text opens in a popup that
// slides up from the bottom on phones (styles: .info-sheet in globals.css)
const InfoDialogBox: React.FC<InfoDialogBoxProps> = ({ id, icon: Icon, title, summary, children }) => {
    const [open, setOpen] = useState(false);
    const [closing, setClosing] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const bodyRef = useRef<HTMLDivElement>(null);
    useScrollLock(open);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !open || dialog.open) return;
        dialog.showModal();
        // Focus the popup itself, not the close button, so no ring shows on open
        bodyRef.current?.focus();
    }, [open]);

    // Play the closing animation, then close for real
    const close = useCallback(() => {
        if (closing) return;
        setClosing(true);
        window.setTimeout(() => {
            dialogRef.current?.close();
            setClosing(false);
            setOpen(false);
        }, CLOSE_MS);
    }, [closing]);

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

            {open && (
                <dialog
                    ref={dialogRef}
                    aria-labelledby={`${id}-title`}
                    onCancel={(e) => { e.preventDefault(); close(); }}
                    onClick={(e) => { if (e.target === dialogRef.current) close(); }}
                    className={`info-sheet overflow-y-auto overscroll-contain bg-white p-0 shadow-2xl ${closing ? 'is-closing' : ''}`}
                >
                    <div ref={bodyRef} tabIndex={-1} className="p-6 outline-none">
                        {/* Grab handle, a hint on phones that this is a sheet */}
                        <div aria-hidden="true" className="-mt-3 mb-3 flex justify-center sm:hidden">
                            <span className="h-1 w-10 rounded-full bg-slate-300" />
                        </div>
                        <div className="flex items-start justify-between gap-4">
                            <h2 id={`${id}-title`} className="text-xl font-bold text-ink">{title}</h2>
                            <button type="button" onClick={close} aria-label="Close" className="-m-2 rounded-full p-2 text-slate-600 hover:bg-band focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                                <IoClose size={22} aria-hidden="true" />
                            </button>
                        </div>
                        {children}
                    </div>
                </dialog>
            )}
        </>
    );
};

export default InfoDialogBox;
