import { knownAmenities } from './amenities';
import { stripMarkdown } from '@/app/components/Markdown';
import { listingPath } from './listingAddress';

// schema.org descriptions of the business and each home, for search engines.
// Only what the page itself shows: the area, never the address.

const ADDRESS = { '@type': 'PostalAddress', addressLocality: 'Maidenhead', addressRegion: 'Berkshire', addressCountry: 'GB' };

export const businessData = (site: string) => ({
    '@context': 'https://schema.org',
    '@type': 'LodgingBusiness',
    name: 'Maidenhead Central',
    description: 'Family-run short stays in Maidenhead, Berkshire.',
    url: site,
    logo: `${site}/images/logo.png`,
    image: `${site}/opengraph-image.jpg`,
    address: ADDRESS,
});

// The name Google shows above our results, read from the home page only
export const siteData = (site: string) => ({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Maidenhead Central',
    alternateName: ['maidenheadcentral.com'],
    url: `${site}/`,
});

interface Home {
    id: string;
    title: string;
    slug?: string | null;
    description: string;
    imageSrc: string;
    images?: string[];
    guestCount: number;
    roomCount: number;
    bathroomCount: number;
    amenities?: string[];
    areaLat?: number | null;
    areaLng?: number | null;
}

export function homeData(home: Home, times: { checkInTime: string | null; checkOutTime: string | null; petsAllowed?: boolean | null } | null, site: string) {
    const hasArea = typeof home.areaLat === 'number' && typeof home.areaLng === 'number';
    return {
        '@context': 'https://schema.org',
        '@type': 'VacationRental',
        identifier: home.id,
        name: home.title,
        description: stripMarkdown(home.description),
        url: `${site}${listingPath(home)}`,
        image: [home.imageSrc, ...(home.images ?? [])].map((src) => new URL(src, site).href),
        address: ADDRESS,
        ...(hasArea && { latitude: home.areaLat, longitude: home.areaLng }),
        ...(times?.checkInTime && { checkinTime: times.checkInTime }),
        ...(times?.checkOutTime && { checkoutTime: times.checkOutTime }),
        ...(typeof times?.petsAllowed === 'boolean' && { petsAllowed: times.petsAllowed }),
        containsPlace: {
            '@type': 'Accommodation',
            additionalType: 'EntirePlace',
            occupancy: { '@type': 'QuantitativeValue', value: home.guestCount },
            numberOfBedrooms: home.roomCount,
            numberOfBathroomsTotal: home.bathroomCount,
            amenityFeature: knownAmenities(home.amenities).map(({ label }) => ({
                '@type': 'LocationFeatureSpecification', name: label, value: true,
            })),
        },
    };
}
