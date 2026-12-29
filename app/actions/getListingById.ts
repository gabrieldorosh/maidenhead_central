import { cache } from 'react';

import prisma from '../libs/prismadb';
import { findBySlug } from '../libs/listingAddress';
import { isObjectId } from '../libs/objectId';
import { toSafeListing } from '../libs/safeListing';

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
const loadListing = cache(async (address: string | undefined, includePrivate: boolean) => {
    const id = address && await findId(address);
    if (!id) return null;

    const listing = await prisma.listing.findUnique({
        where: { id },
        // Only public fields: this is sent to every visitor
        include: { user: { select: { id: true, name: true, image: true } } },
    });
    return listing && toSafeListing(listing, includePrivate);
});

// There are only a few homes, so matching their addresses here is cheap
async function findId(address: string): Promise<string | undefined> {
    if (isObjectId(address)) return address;
    const homes = await prisma.listing.findMany({
        select: { id: true, title: true, slug: true, oldSlugs: true },
        orderBy: { createdAt: 'asc' },
    });
    return findBySlug(homes, address)?.id;
}
