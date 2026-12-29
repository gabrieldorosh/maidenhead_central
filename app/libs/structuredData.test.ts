import { describe, expect, it } from 'vitest';

import { homeData, siteData } from './structuredData';

const home = {
    id: 'a'.repeat(24), title: 'Stonefield Park', description: '**Bright** home', imageSrc: '/a.jpg', images: ['https://img.test/b.jpg'],
    guestCount: 4, roomCount: 2, bathroomCount: 1, amenities: ['wifi', 'helipad'], areaLat: null, areaLng: null,
};

describe('homeData', () => {
    it('describes a home with full links and only what its page shows', () => {
        const data = homeData(home, { checkInTime: '16:00', checkOutTime: null }, 'https://site.test');
        expect(data.url).toBe('https://site.test/listings/stonefield-park');
        expect(data.image).toEqual(['https://site.test/a.jpg', 'https://img.test/b.jpg']);
        expect(data.description).toBe('Bright home');
        expect(data).toMatchObject({ checkinTime: '16:00' });
        expect(data).not.toHaveProperty('checkoutTime');
        expect(data).not.toHaveProperty('latitude');
        expect(data.containsPlace.amenityFeature.map((a) => a.name)).toEqual(['Wi-Fi']);
        expect(JSON.stringify(data)).not.toMatch(/postalCode|streetAddress/);
    });
});

describe('siteData', () => {
    it('gives the site name and its home page address', () => {
        expect(siteData('https://site.test')).toMatchObject({ '@type': 'WebSite', name: 'Maidenhead Central', url: 'https://site.test/' });
    });
});
