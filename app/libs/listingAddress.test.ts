import { describe, expect, it } from 'vitest';

import { findBySlug, freeSlug, listingPath, slugify } from './listingAddress';

const id = (n: number) => String(n).padStart(24, '0');

describe('slugify', () => {
    it('makes a readable address from a name', () => {
        expect(slugify('Stonefield Park')).toBe('stonefield-park');
        expect(slugify("  Gabe's Café & Garden, 5 beds! ")).toBe('gabes-cafe-and-garden-5-beds');
    });
    it('keeps to 60 characters without a trailing dash', () => {
        const slug = slugify('a'.repeat(59) + ' long name')!;
        expect(slug).toBe('a'.repeat(59));
    });
    it('gives nothing for names without letters, or that look like an id', () => {
        expect(slugify('🏡 !')).toBeNull();
        expect(slugify('67670d6dbb29f3bad8b4e856')).toBeNull();
    });
});

describe('listingPath', () => {
    it('uses the set address, then the name, then the id', () => {
        expect(listingPath({ id: id(1), title: 'Stonefield Park', slug: 'stonefield' })).toBe('/listings/stonefield');
        expect(listingPath({ id: id(1), title: 'Stonefield Park', slug: null })).toBe('/listings/stonefield-park');
        expect(listingPath({ id: id(1), title: '🏡' })).toBe(`/listings/${id(1)}`);
    });
});

describe('findBySlug', () => {
    const homes = [
        { id: id(1), title: 'High Town Road', slug: 'town', oldSlugs: ['high-town-road', 'edith'] },
        { id: id(2), title: 'Edith' },
    ];
    it('finds homes by set address, name and earlier address', () => {
        expect(findBySlug(homes, 'Town')?.id).toBe(id(1));
        expect(findBySlug(homes, 'high-town-road')?.id).toBe(id(1));
        expect(findBySlug(homes, 'nowhere')).toBeNull();
    });
    it('prefers a current address over an earlier one', () => {
        expect(findBySlug(homes, 'edith')?.id).toBe(id(2));
    });
    it('numbers an address another home has', () => {
        expect(freeSlug('town', homes)).toBe('town-2');
        expect(freeSlug('garden', homes)).toBe('garden');
    });
});
