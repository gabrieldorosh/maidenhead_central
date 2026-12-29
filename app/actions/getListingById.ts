import { cache } from 'react';

import prisma from '../libs/prismadb';
import { findBySlug } from '../libs/listingAddress';
import { isObjectId } from '../libs/objectId';

interface IParams {
    // The id, or the readable part of the web address
    listingId?: string;
}

interface IOptions {
    // Only for admin pages: the calendar feed URL and iCal export token are secrets
    includePrivate?: boolean;
}

export default function getListingById({ listingId }: IParams, { includePrivate = false }: IOptions = {}) {
    return loadListing(listingId, includePrivate);
}

// A page and its title both ask for the home: cached so one visit loads it once
const loadListing = cache(async (listingId: string | undefined, includePrivate: boolean) => {
    try {
        // Don't need to check anything as this is not an API route
        // listingId can be used directly.

        if (!listingId) {
            return null;
        }

        // Unknown addresses show "Listing not found" instead of an error page.
        // There are only a few homes, so matching them here is cheap.
        const id = isObjectId(listingId)
            ? listingId
            : findBySlug(await prisma.listing.findMany({
                select: { id: true, title: true, slug: true, oldSlugs: true },
                orderBy: { createdAt: 'asc' },
            }), listingId)?.id;
        if (!id) {
            return null;
        }

        const listing = await prisma.listing.findUnique({
            where: {
                id
            },
            include: {
                // Only public fields: this is sent to every visitor
                user: {
                    select: { id: true, name: true, image: true }
                }
            }
        });

        if (!listing) {
            return null;
        }

        return {
            ...listing,
            icsUrl: includePrivate ? listing.icsUrl : null,
            icalExportToken: includePrivate ? listing.icalExportToken : null,
            createdAt: listing.createdAt.toISOString(),
            lastIcsSyncAt: listing.lastIcsSyncAt?.toISOString() || null,
            // Sync status is for admins only
            lastIcsSyncSummary: includePrivate ? listing.lastIcsSyncSummary : null,
            lastIcsSyncError: includePrivate ? listing.lastIcsSyncError : null,
            lastIcsSyncErrorAt: includePrivate ? listing.lastIcsSyncErrorAt?.toISOString() || null : null,
        };
    } catch (error: unknown) {
        // Narrow down the error type
        if (error instanceof Error) {
            throw new Error(error.message);
        }
        // Otherwise
        throw new Error('An unknown error occurred');
    }
});
