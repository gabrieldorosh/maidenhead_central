import { describe, expect, it } from 'vitest';

import { knownAmenities, validAmenities } from './amenities';

describe('amenities', () => {
    it('saves each one once, in the order guests see', () => {
        expect(validAmenities(['tv', 'wifi', 'tv'])).toEqual(['wifi', 'tv']);
        expect(validAmenities([])).toEqual([]);
    });

    it('refuses anything not on the list', () => {
        expect(validAmenities(['wifi', 'helipad'])).toBeNull();
        expect(validAmenities('wifi')).toBeNull();
        expect(validAmenities([{ key: 'wifi' }])).toBeNull();
    });

    it('skips unknown ones when showing', () => {
        expect(knownAmenities(['helipad', 'garden']).map((a) => a.label)).toEqual(['Garden']);
        expect(knownAmenities(undefined)).toEqual([]);
    });
});
