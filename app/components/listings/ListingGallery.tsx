'use client';

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { IoChevronBack, IoChevronForward, IoClose } from "react-icons/io5";

import { useFocusTrap } from "@/app/hooks/useFocusTrap";
import { useEdgeFade } from "@/app/hooks/useEdgeFade";

interface ListingGalleryProps {
    title: string;
    photos: string[];
}

// Cover plus up to four photos in a grid on desktop, a swipeable strip on
// mobile, and a full-screen viewer for all of them.
const ListingGallery: React.FC<ListingGalleryProps> = ({ title, photos }) => {
    const [viewerIndex, setViewerIndex] = useState<number | null>(null);
    const [stripIndex, setStripIndex] = useState(0);
    const stripRef = useRef<HTMLDivElement>(null);
    const viewerRef = useRef<HTMLDivElement>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    useFocusTrap(dialogRef, viewerIndex !== null);
    const thumbsRef = useRef<HTMLDivElement>(null);
    useEdgeFade(thumbsRef, viewerIndex !== null);
    const indexRef = useRef(0);
    useEffect(() => { indexRef.current = viewerIndex ?? 0; }, [viewerIndex]);
    const openerRef = useRef<HTMLElement | null>(null);

    const open = useCallback((index: number) => {
        openerRef.current = document.activeElement as HTMLElement;
        setViewerIndex(index);
    }, []);
    // Fades out first (styles: .photo-viewer in globals.css)
    const [closing, setClosing] = useState(false);
    const close = useCallback(() => {
        setClosing(true);
        window.setTimeout(() => {
            setClosing(false);
            setViewerIndex(null);
            openerRef.current?.focus();
        }, 180);
    }, []);

    const scrollViewerTo = useCallback((index: number) => {
        const slides = viewerRef.current?.children;
        const clamped = Math.max(0, Math.min(photos.length - 1, index));
        // Slide to the next or previous photo; jump straight to any other one,
        // so picking the last thumbnail doesn't scroll past every photo
        const behavior = Math.abs(clamped - indexRef.current) === 1 ? 'smooth' : 'instant';
        (slides?.[clamped] as HTMLElement | undefined)?.scrollIntoView({ behavior, inline: 'center', block: 'nearest' });
        setViewerIndex(clamped);
    }, [photos.length]);

    useEffect(() => {
        if (viewerIndex === null) return;
        // Jump to the chosen photo when the viewer opens
        const slide = viewerRef.current?.children[viewerIndex] as HTMLElement | undefined;
        slide?.scrollIntoView({ inline: 'center', block: 'nearest' });
        viewerRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowRight') scrollViewerTo(indexRef.current + 1);
            if (e.key === 'ArrowLeft') scrollViewerTo(indexRef.current - 1);
        };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewerIndex === null]);

    useEffect(() => {
        if (viewerIndex === null) return;
        const thumb = thumbsRef.current?.children[viewerIndex] as HTMLElement | undefined;
        thumb?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }, [viewerIndex]);

    const onViewerScroll = () => {
        const el = viewerRef.current;
        if (el) setViewerIndex(Math.round(el.scrollLeft / el.clientWidth));
    };
    const onStripScroll = () => {
        const el = stripRef.current;
        if (el) setStripIndex(Math.round(el.scrollLeft / el.clientWidth));
    };

    if (photos.length === 0) return null;
    const grid = photos.slice(0, 5);

    return (
        <>
            {/* Mobile: swipe through every photo */}
            <div className="relative -mx-4 sm:-mx-6 md:hidden">
                <div ref={stripRef} onScroll={onStripScroll} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]">
                    {photos.map((src, i) => (
                        <button key={src + i} type="button" onClick={() => open(i)} className="focus-inside relative aspect-[4/3] w-full shrink-0 snap-center bg-band" aria-label={`Open photo ${i + 1} of ${photos.length}`}>
                            <Image src={src} alt="" fill sizes="100vw" className="object-cover" preload={i === 0} />
                        </button>
                    ))}
                </div>
                {photos.length > 1 && (
                    <span className="absolute bottom-3 right-3 rounded-lg bg-ink/75 px-2.5 py-1 text-sm font-semibold text-white">
                        {stripIndex + 1} / {photos.length}
                    </span>
                )}
            </div>

            {/* Desktop: cover and up to four more */}
            <div className={`relative hidden gap-2 overflow-hidden rounded-3xl md:grid ${grid.length > 1 ? 'h-[460px] grid-cols-4 grid-rows-2' : 'h-[520px]'}`}>
                {grid.map((src, i) => (
                    <button
                        key={src + i}
                        type="button"
                        onClick={() => open(i)}
                        aria-label={`Open photo ${i + 1} of ${photos.length}`}
                        className={`focus-inside group relative overflow-hidden bg-band ${i === 0 && grid.length > 1 ? 'col-span-2 row-span-2' : ''} ${grid.length === 2 && i === 1 ? 'col-span-2 row-span-2' : ''} ${grid.length === 3 && i > 0 ? 'col-span-2' : ''}`}
                    >
                        <Image src={src} alt={i === 0 ? title : ''} fill sizes={i === 0 ? '(max-width: 1280px) 50vw, 640px' : '320px'} className="object-cover transition duration-500 group-hover:scale-[1.03]" preload={i === 0} fetchPriority={i === 0 ? 'high' : undefined} />
                    </button>
                ))}
                {photos.length > 1 && (
                    <button type="button" onClick={() => open(0)} className="press absolute bottom-4 right-4 min-h-[44px] rounded-xl border border-line bg-white px-4 text-sm font-bold text-ink shadow transition hover:bg-band">
                        Show all {photos.length} photos
                    </button>
                )}
            </div>

            {viewerIndex !== null && (
                <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={`${title} photos`} className={`photo-viewer fixed inset-0 z-[60] flex flex-col bg-white ${closing ? 'is-closing' : ''}`}>
                    <div className="flex items-center justify-between border-b border-line px-4 py-3 md:px-6">
                        <span className="font-semibold text-ink">{viewerIndex + 1} of {photos.length}</span>
                        <button type="button" onClick={close} aria-label="Close photos" className="grid h-11 w-11 place-items-center rounded-full text-ink hover:bg-band">
                            <IoClose size={24} />
                        </button>
                    </div>
                    <div className="relative flex min-h-0 flex-1">
                        <div ref={viewerRef} tabIndex={0} role="group" aria-label="Photos, use the arrow keys" onScroll={onViewerScroll} className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto focus-visible:[outline-offset:-3px] [scrollbar-width:none]">
                            {photos.map((src, i) => (
                                <div key={src + i} className="relative h-full w-full shrink-0 snap-center">
                                    {/* Same frame for every photo, whatever its shape */}
                                    <div className="absolute inset-x-3 inset-y-3 md:inset-x-24 md:inset-y-6">
                                        <Image src={src} alt={`${title}, photo ${i + 1}`} fill sizes="100vw" className="object-contain" />
                                    </div>
                                </div>
                            ))}
                        </div>
                        {photos.length > 1 && (
                            <>
                                <button type="button" onClick={() => scrollViewerTo(viewerIndex - 1)} disabled={viewerIndex === 0} aria-label="Previous photo" className="absolute left-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-sm hover:bg-band disabled:opacity-30 md:grid">
                                    <IoChevronBack size={22} />
                                </button>
                                <button type="button" onClick={() => scrollViewerTo(viewerIndex + 1)} disabled={viewerIndex === photos.length - 1} aria-label="Next photo" className="absolute right-4 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-sm hover:bg-band disabled:opacity-30 md:grid">
                                    <IoChevronForward size={22} />
                                </button>
                            </>
                        )}
                    </div>
                    {photos.length > 1 && (
                        <div className="border-t border-line">
                            <div ref={thumbsRef} className="flex gap-2 overflow-x-auto px-4 py-3 md:px-6 [scrollbar-width:thin] [&>*:first-child]:ml-auto [&>*:last-child]:mr-auto">
                                {photos.map((src, i) => (
                                    <button
                                        key={src + i}
                                        type="button"
                                        onClick={() => scrollViewerTo(i)}
                                        aria-label={`Show photo ${i + 1}`}
                                        aria-current={i === viewerIndex ? 'true' : undefined}
                                        className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg transition md:h-16 md:w-24 ${i === viewerIndex ? 'ring-2 ring-primary ring-offset-2' : 'opacity-60 hover:opacity-100'}`}
                                    >
                                        <Image src={src} alt="" fill sizes="96px" className="object-cover" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );
};

export default ListingGallery;
