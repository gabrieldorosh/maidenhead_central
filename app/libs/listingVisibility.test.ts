import { describe, expect, it } from 'vitest';

import {
    isListingVisibility,
    isPubliclyVisible,
    publicListingWhere,
    visibilityOf,
} from './listingVisibility';

describe('listing visibility', () => {
    it('recognises the three values only', () => {
        expect(isListingVisibility('published')).toBe(true);
        expect(isListingVisibility('hidden')).toBe(true);
        expect(isListingVisibility('archived')).toBe(true);
        expect(isListingVisibility('Hidden')).toBe(false);
        expect(isListingVisibility('deleted')).toBe(false);
        expect(isListingVisibility(null)).toBe(false);
        expect(isListingVisibility(1)).toBe(false);
    });

    it('treats listings saved before the field existed as published', () => {
        expect(visibilityOf({})).toBe('published');
        expect(visibilityOf({ visibility: null })).toBe('published');
        expect(isPubliclyVisible({ visibility: undefined })).toBe(true);
    });

    it('treats an unknown stored value as published rather than crashing', () => {
        expect(visibilityOf({ visibility: 'something-else' })).toBe('published');
    });

    it('only published listings are public', () => {
        expect(isPubliclyVisible({ visibility: 'published' })).toBe(true);
        expect(isPubliclyVisible({ visibility: 'hidden' })).toBe(false);
        expect(isPubliclyVisible({ visibility: 'archived' })).toBe(false);
    });

    it('the database filter also matches documents without the field', () => {
        // Prisma's notIn skips MongoDB documents missing the field, so the
        // filter must list "missing" explicitly.
        expect(publicListingWhere.OR).toEqual(
            expect.arrayContaining([
                { visibility: 'published' },
                { visibility: null },
                { visibility: { isSet: false } },
            ])
        );
    });
});
