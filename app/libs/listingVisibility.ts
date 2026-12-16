// published: shown to everyone. hidden: temporarily off the site (e.g. a
// long-term resident). archived: permanently retired (e.g. sold). Hidden and
// archived listings keep all their data and reservations.
export const LISTING_VISIBILITY = ['published', 'hidden', 'archived'] as const;

export type ListingVisibility = (typeof LISTING_VISIBILITY)[number];

export const LISTING_VISIBILITY_LABELS: Record<ListingVisibility, string> = {
    published: 'Published',
    hidden: 'Hidden',
    archived: 'Archived',
};

export function isListingVisibility(value: unknown): value is ListingVisibility {
    return typeof value === 'string' && (LISTING_VISIBILITY as readonly string[]).includes(value);
}

// Listings created before this field existed have no value: treat them as published.
export function visibilityOf(listing: { visibility?: string | null }): ListingVisibility {
    return isListingVisibility(listing.visibility) ? listing.visibility : 'published';
}

export function isPubliclyVisible(listing: { visibility?: string | null }): boolean {
    return visibilityOf(listing) === 'published';
}

// Prisma filter for listings the public may see (also matches old documents
// without the field).
export const publicListingWhere = {
    OR: [
        { visibility: 'published' },
        { visibility: null },
        { visibility: { isSet: false } },
    ],
};
