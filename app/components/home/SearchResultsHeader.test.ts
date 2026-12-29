import { describe, expect, it } from 'vitest';

import { subtitleFor } from './SearchResultsHeader';

describe('search results heading', () => {
    it('reads properly for one home and for several', () => {
        expect(subtitleFor(1, 0, null)).toBe('1 home matches your search');
        expect(subtitleFor(3, 0, null)).toBe('3 homes match your search');
    });
    it('counts homes that need a longer stay', () => {
        expect(subtitleFor(1, 1, 2)).toBe('1 home matches your search. 1 more home needs a longer stay.');
        expect(subtitleFor(2, 2, 2)).toBe('2 homes match your search. 2 more homes need a longer stay.');
        expect(subtitleFor(0, 2, 3)).toBe('No homes for that many nights. Stays start at 3 nights.');
    });
});
