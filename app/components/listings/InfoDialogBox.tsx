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
    const closingRef = useRef(false);
    const close = useCallback(() => {
        if (closingRef.current) return;
        closingRef.current = true;
        setClosing(true);
        window.setTimeout(() => {
            dialogRef.current?.close();
            closingRef.current = false;
            setClosing(false);
            setOpen(false);
        }, CLOSE_MS);
    }, []);

    // On phones the sheet can be dragged down to close: from anywhere when its
    // content is scrolled to the top, like other apps' sheets
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!open || !dialog) return;
        let startY = 0;
        let startTime = 0;
        let dy = 0;
        let dragging = false;
        let tracking = false;
        const isSheet = () => !window.matchMedia('(min-width: 640px)').matches;
        const onStart = (e: TouchEvent) => {
            if (!isSheet() || e.touches.length !== 1 || closingRef.current) return;
            tracking = true;
            dragging = false;
            startY = e.touches[0].clientY;
            startTime = performance.now();
            dy = 0;
        };
        const onMove = (e: TouchEvent) => {
            if (!tracking) return;
            const delta = e.touches[0].clientY - startY;
            if (!dragging) {
                // Only a downward pull with the content at its top starts a drag
                if (delta < 6 || dialog.scrollTop > 0) {
                    if (Math.abs(delta) > 6) tracking = false;
                    return;
                }
                dragging = true;
                startY = e.touches[0].clientY;
                startTime = performance.now();
            }
            e.preventDefault();
            dy = Math.max(0, e.touches[0].clientY - startY);
            dialog.style.transition = 'none';
            dialog.style.transform = `translateY(${dy}px)`;
        };
        const onEnd = () => {
            if (!tracking) return;
            tracking = false;
            if (!dragging) return;
            dragging = false;
            const speed = dy / Math.max(1, performance.now() - startTime);
            if (dy > dialog.offsetHeight * 0.25 || (speed > 0.5 && dy > 30)) {
                // The closing animation carries on from where the finger let go
                dialog.style.transition = '';
                close();
                window.setTimeout(() => { dialog.style.transform = ''; }, CLOSE_MS);
            } else {
                dialog.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
                dialog.style.transform = '';
            }
        };
        dialog.addEventListener('touchstart', onStart, { passive: true });
        dialog.addEventListener('touchmove', onMove, { passive: false });
        dialog.addEventListener('touchend', onEnd);
        dialog.addEventListener('touchcancel', onEnd);
        return () => {
            dialog.removeEventListener('touchstart', onStart);
            dialog.removeEventListener('touchmove', onMove);
            dialog.removeEventListener('touchend', onEnd);
            dialog.removeEventListener('touchcancel', onEnd);
        };
    }, [open, close]);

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
                        {/* Grab handle: drag the sheet down to close it */}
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
