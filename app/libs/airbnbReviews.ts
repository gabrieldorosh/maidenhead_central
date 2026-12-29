// The homes that are also on Airbnb, for linking to their reviews there.
// Link only: Airbnb doesn't allow its ratings, review text or logo to be
// copied here.
export const AIRBNB_LISTINGS = [
    { slug: 'stonefield-park', title: 'Stonefield Park', url: 'https://www.airbnb.co.uk/rooms/867765444507303063' },
    { slug: 'high-town-road', title: 'High Town Road', url: 'https://www.airbnb.co.uk/rooms/879188429678696519' },
    { slug: 'edith-road', title: 'Edith Road', url: 'https://www.airbnb.co.uk/rooms/847846862818793429' },
];

export function airbnbUrl(slug: string | null | undefined): string | null {
    return AIRBNB_LISTINGS.find((home) => home.slug === slug)?.url ?? null;
}
