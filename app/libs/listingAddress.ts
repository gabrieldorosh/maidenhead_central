// A home's web address: /listings/stonefield-park. Hosts can set the last part
// (Listing.slug); until they do it's made from the name. Links with the id, or
// with an address the home used before, still work (getListingById).

export const MAX_SLUG_LENGTH = 60;

const LISTING_ID = /^[a-f0-9]{24}$/i;

interface Addressed {
    id: string;
    title: string;
    slug?: string | null;
}

export const isListingId = (value: string) => LISTING_ID.test(value);

// "Stonefield Park" -> "stonefield-park". Null when nothing usable is left.
export function slugify(text: string): string | null {
    const slug = text
        .normalize('NFKD')
        .replace(/[\u0300-\u036f'’]/g, '')
        .toLowerCase()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, MAX_SLUG_LENGTH)
        .replace(/^-+|-+$/g, '');
    return slug && !isListingId(slug) ? slug : null;
}

export const listingSlug = (listing: Addressed) => listing.slug || slugify(listing.title) || listing.id;

export const listingPath = (listing: Addressed) => `/listings/${listingSlug(listing)}`;

type WithHistory = Addressed & { oldSlugs?: string[] };

// Which home an address belongs to: one set by a host first, then one made
// from a name, then one a home used before.
export function findBySlug<T extends WithHistory>(listings: T[], value: string): T | null {
    const slug = value.toLowerCase();
    return listings.find((l) => l.slug === slug)
        ?? listings.find((l) => listingSlug(l) === slug)
        ?? listings.find((l) => l.oldSlugs?.includes(slug))
        ?? null;
}

// The slug itself, or with -2, -3... when another home has it
export function freeSlug(slug: string, others: WithHistory[]): string {
    let candidate = slug;
    for (let n = 2; findBySlug(others, candidate); n++) {
        const suffix = `-${n}`;
        candidate = slug.slice(0, MAX_SLUG_LENGTH - suffix.length).replace(/-+$/, '') + suffix;
    }
    return candidate;
}
