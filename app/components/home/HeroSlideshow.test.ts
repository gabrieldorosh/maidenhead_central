import { describe, expect, it } from 'vitest';

import { firstDot, heroSlides } from './HeroSlideshow';
import { SafeListing } from '@/app/types';

const listing = (id: string, imageSrc: string, images: string[], badge: string | null = null, slideshowImages: string[] = []) =>
    ({ id, title: id, imageSrc, images, badge, slideshowImages }) as unknown as SafeListing;

describe('heroSlides', () => {
    it('shows only the photos picked for the homepage, taking turns between homes', () => {
        const slides = heroSlides([
            listing('a', 'a0', ['a1', 'a2', 'a3'], null, ['a2', 'a0', 'a3']),
            listing('b', 'b0', ['b1'], null, ['b1']),
        ]);
        expect(slides.map((s) => s.src)).toEqual(['a2', 'b1', 'a0', 'a3']);
    });

    it('skips a home with nothing picked, and picked photos that were since removed', () => {
        const slides = heroSlides([
            listing('a', 'a0', ['a1'], null, ['gone', 'a1']),
            listing('b', 'b0', ['b1']),
        ]);
        expect(slides.map((s) => s.src)).toEqual(['a1']);
    });

    it("uses each home's cover until any photo is picked", () => {
        expect(heroSlides([listing('a', 'a0', ['a1']), listing('b', 'b0', [])]).map((s) => s.src)).toEqual(['a0', 'b0']);
    });

    it('keeps each slide linked to its home and badge', () => {
        const [slide] = heroSlides([listing('a', 'a0', [], 'Most popular')]);
        expect(slide).toEqual({ src: 'a0', href: '/listings/a', title: 'a', badge: 'Most popular' });
    });

    it('is empty without homes', () => {
        expect(heroSlides([])).toEqual([]);
    });
});

describe('firstDot', () => {
    it('keeps the current dot in the middle, and stops at both ends', () => {
        expect([0, 2, 3, 8, 13, 15].map((i) => firstDot(i, 16))).toEqual([0, 0, 1, 6, 11, 11]);
    });

    it('never moves when every dot fits', () => {
        expect([0, 2, 4].map((i) => firstDot(i, 5))).toEqual([0, 0, 0]);
        expect(firstDot(1, 2)).toBe(0);
    });
});
