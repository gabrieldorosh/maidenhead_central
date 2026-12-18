import { describe, expect, it } from 'vitest';

import { heroSlides } from './HeroSlideshow';
import { SafeListing } from '@/app/types';

const listing = (id: string, imageSrc: string, images: string[], badge: string | null = null) =>
    ({ id, title: id, imageSrc, images, badge }) as unknown as SafeListing;

describe('heroSlides', () => {
    it('takes turns between homes, gallery photos first', () => {
        const slides = heroSlides([
            listing('a', 'a0', ['a1', 'a2', 'a3']),
            listing('b', 'b0', ['b1']),
        ]);
        expect(slides.map((s) => s.src)).toEqual(['a1', 'b1', 'a2', 'b0', 'a3']);
    });

    it('uses the cover when there is no gallery, and skips duplicates of it', () => {
        expect(heroSlides([listing('a', 'a0', ['a0'])]).map((s) => s.src)).toEqual(['a0']);
    });

    it('keeps each slide linked to its home and badge', () => {
        const [slide] = heroSlides([listing('a', 'a0', [], 'Most popular')]);
        expect(slide).toEqual({ src: 'a0', listingId: 'a', title: 'a', badge: 'Most popular' });
    });

    it('is empty without homes', () => {
        expect(heroSlides([])).toEqual([]);
    });
});
