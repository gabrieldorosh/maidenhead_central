'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

import { BADGES_ENABLED } from '@/app/libs/features';
import { listingPath } from '@/app/libs/listingAddress';
import { SafeListing } from '@/app/types';

export interface HeroSlide {
    src: string;
    href: string;
    title: string;
    badge?: string | null;
}

export const SLIDE_INTERVAL_MS = 5000;

// At most this many dots show at once; the row slides along with the photos
export const MAX_DOTS = 5;

// First dot in view, keeping the current one in the middle where it can be
export function firstDot(index: number, count: number): number {
    return Math.max(0, Math.min(index - Math.floor(MAX_DOTS / 2), count - MAX_DOTS));
}

// The photos each host ticked "Show on homepage" for, taking turns between
// homes so the first slides show different places. Until any are ticked,
// each home's cover is used.
export function heroSlides(listings: SafeListing[]): HeroSlide[] {
    const slideFor = (listing: SafeListing, src: string): HeroSlide =>
        ({ src, href: listingPath(listing), title: listing.title, badge: listing.badge });
    let perListing = listings.map((listing) => {
        const photos = new Set([listing.imageSrc, ...(listing.images ?? [])].filter(Boolean));
        const picked = Array.from(new Set(listing.slideshowImages ?? [])).filter((src) => photos.has(src));
        return picked.map((src) => slideFor(listing, src));
    });
    if (perListing.every((photos) => photos.length === 0)) {
        perListing = listings.filter((listing) => listing.imageSrc).map((listing) => [slideFor(listing, listing.imageSrc)]);
    }
    const slides: HeroSlide[] = [];
    const rounds = Math.max(0, ...perListing.map((photos) => photos.length));
    for (let round = 0; round < rounds; round++) {
        for (const photos of perListing) {
            if (photos[round]) slides.push(photos[round]);
        }
    }
    return slides;
}

// Star from the logo
const Sparkle = ({ className = '' }: { className?: string }) => (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
        <path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="currentColor" />
    </svg>
);

// Crossfading hero photos. Moves on every few seconds, pauses while hovered
// or focused, and stays still for people who prefer reduced motion.
const HeroSlideshow: React.FC<{ slides: HeroSlide[] }> = ({ slides }) => {
    const [index, setIndex] = useState(0);
    // Photos load as they come up: the one showing, its neighbours, and any
    // already seen. Loading them all at once cost phones over 1 MB.
    const [seen, setSeen] = useState<number[]>([0]);
    if (!seen.includes(index)) setSeen([...seen, index]);
    const isNear = (i: number) => {
        const apart = Math.abs(i - index);
        return seen.includes(i) || Math.min(apart, slides.length - apart) <= 1;
    };
    const [paused, setPaused] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReducedMotion(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    // Restarts after every change, so a swipe or tap gets the full few seconds
    useEffect(() => {
        if (paused || reducedMotion || slides.length < 2) return;
        const timer = window.setTimeout(() => setIndex((i) => (i + 1) % slides.length), SLIDE_INTERVAL_MS);
        return () => window.clearTimeout(timer);
    }, [index, paused, reducedMotion, slides.length]);

    // Swipe left or right on touch screens; a swipe doesn't open the home
    const touchStart = useRef<{ x: number; y: number } | null>(null);
    const swiped = useRef(false);
    const onTouchStart = (e: React.TouchEvent) => {
        const touch = e.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
        swiped.current = false;
    };
    const onTouchEnd = (e: React.TouchEvent) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || slides.length < 2) return;
        const touch = e.changedTouches[0];
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
        swiped.current = true;
        setIndex((i) => (i + (dx < 0 ? 1 : -1) + slides.length) % slides.length);
    };

    if (slides.length === 0) return null;
    const current = slides[index % slides.length];
    const dotsFrom = firstDot(index, slides.length);
    const dotsTo = Math.min(dotsFrom + MAX_DOTS, slides.length) - 1;
    const go = (step: number) => setIndex((i) => (i + step + slides.length) % slides.length);
    const arrow = "on-photo absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-md transition hover:bg-white focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100";

    return (
        <div
            className="group home-fade-up relative aspect-[5/4] overflow-hidden rounded-3xl bg-band"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            onTouchCancel={() => { touchStart.current = null; }}
            onClickCapture={(e) => {
                if (swiped.current) { e.preventDefault(); e.stopPropagation(); swiped.current = false; }
            }}
            style={{ touchAction: 'pan-y pinch-zoom' }}
            aria-roledescription="carousel"
            aria-label="Photos of our homes"
        >
            {slides.map((slide, i) => (
                <Link
                    key={slide.src + i}
                    href={slide.href}
                    tabIndex={i === index ? 0 : -1}
                    aria-hidden={i === index ? undefined : true}
                    className={`focus-inside absolute inset-0 transition-opacity duration-700 ease-out ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                >
                    {isNear(i) && (
                        <Image
                            src={slide.src}
                            alt={slide.title}
                            fill
                            preload={i === 0}
                            fetchPriority={i === 0 ? 'high' : 'low'}
                            className="object-cover"
                            sizes="(max-width: 1024px) 100vw, 45vw"
                        />
                    )}
                </Link>
            ))}

            {BADGES_ENABLED && current.badge && (
                <span className="pointer-events-none absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-1.5 overflow-hidden rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-ink">
                    <Sparkle className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">{current.badge}</span>
                </span>
            )}

            {/* Which home this photo is from */}
            <span
                className="pointer-events-none absolute bottom-10 left-4 max-w-[calc(100%-2rem)] truncate rounded-lg bg-ink/75 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur-sm"
                aria-live="polite"
                data-testid="slide-home"
            >
                {current.title}
            </span>

            {slides.length > 1 && (
                <>
                    <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${arrow} left-3`}>
                        <IoChevronBack size={22} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${arrow} right-3`}>
                        <IoChevronForward size={22} aria-hidden="true" />
                    </button>
                    <div
                        className="absolute bottom-3 left-1/2 -translate-x-1/2 overflow-hidden"
                        style={{ width: `${(dotsTo - dotsFrom + 1) * 1.5}rem` }}
                    >
                        <div
                            className="flex transition-transform duration-300 ease-out motion-reduce:transition-none"
                            style={{ transform: `translateX(-${dotsFrom * 1.5}rem)` }}
                        >
                            {slides.map((slide, i) => {
                                const inView = i >= dotsFrom && i <= dotsTo;
                                // A smaller end dot hints at more photos that way
                                const more = (i <= dotsFrom && dotsFrom > 0) || (i >= dotsTo && dotsTo < slides.length - 1);
                                return (
                                    <button
                                        key={slide.src + i}
                                        type="button"
                                        onClick={() => setIndex(i)}
                                        tabIndex={inView ? undefined : -1}
                                        aria-hidden={inView ? undefined : true}
                                        aria-label={`Show photo ${i + 1} of ${slides.length}`}
                                        aria-current={i === index ? 'true' : undefined}
                                        className="focus-inside relative grid h-6 w-6 shrink-0 place-items-center rounded-md"
                                    >
                                        <span className={`block rounded-full bg-white shadow transition-all ${i === index ? 'h-2 w-5' : more ? 'h-1.5 w-1.5 opacity-70' : 'h-2 w-2 opacity-70'}`} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

export default HeroSlideshow;
