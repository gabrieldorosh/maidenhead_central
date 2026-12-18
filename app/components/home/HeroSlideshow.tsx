'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { SafeListing } from '@/app/types';

export interface HeroSlide {
    src: string;
    listingId: string;
    title: string;
    badge?: string | null;
}

export const SLIDE_INTERVAL_MS = 5000;
const PHOTOS_PER_HOME = 3;

// A few photos from each home, taking turns between homes so the first
// slides show different places. The first card already shows each cover,
// so gallery photos come first when there are any.
export function heroSlides(listings: SafeListing[], perHome = PHOTOS_PER_HOME): HeroSlide[] {
    const perListing = listings.map((listing) => {
        const gallery = (listing.images ?? []).filter((src) => src && src !== listing.imageSrc);
        const photos = [...gallery, listing.imageSrc].filter(Boolean).slice(0, perHome);
        return photos.map((src) => ({ src, listingId: listing.id, title: listing.title, badge: listing.badge }));
    });
    const slides: HeroSlide[] = [];
    for (let round = 0; round < perHome; round++) {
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
    const [paused, setPaused] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReducedMotion(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (paused || reducedMotion || slides.length < 2) return;
        const timer = window.setInterval(() => setIndex((i) => (i + 1) % slides.length), SLIDE_INTERVAL_MS);
        return () => window.clearInterval(timer);
    }, [paused, reducedMotion, slides.length]);

    if (slides.length === 0) return null;
    const current = slides[index % slides.length];

    return (
        <div
            className="home-fade-up relative aspect-[5/4] overflow-hidden rounded-3xl bg-band"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            aria-roledescription="carousel"
            aria-label="Photos of our homes"
        >
            {slides.map((slide, i) => (
                <Link
                    key={slide.src + i}
                    href={`/listings/${slide.listingId}`}
                    tabIndex={i === index ? 0 : -1}
                    aria-hidden={i === index ? undefined : true}
                    className={`absolute inset-0 transition-opacity duration-1000 ease-out ${i === index ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
                >
                    <Image
                        src={slide.src}
                        alt={slide.title}
                        fill
                        preload={i === 0}
                        fetchPriority={i === 0 ? 'high' : 'low'}
                        className="object-cover"
                        sizes="(max-width: 1024px) 100vw, 45vw"
                    />
                </Link>
            ))}

            {current.badge && (
                <span className="pointer-events-none absolute left-4 top-4 inline-flex max-w-[calc(100%-2rem)] items-center gap-1.5 overflow-hidden rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-ink">
                    <Sparkle className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">{current.badge}</span>
                </span>
            )}

            {slides.length > 1 && (
                <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                    {slides.map((slide, i) => (
                        <button
                            key={slide.src + i}
                            type="button"
                            onClick={() => setIndex(i)}
                            aria-label={`Show photo ${i + 1} of ${slides.length}`}
                            aria-current={i === index ? 'true' : undefined}
                            className="grid h-6 w-6 place-items-center"
                        >
                            <span className={`block h-2 rounded-full bg-white shadow transition-all ${i === index ? 'w-5' : 'w-2 opacity-70'}`} />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default HeroSlideshow;
