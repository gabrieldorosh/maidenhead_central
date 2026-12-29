import type { MetadataRoute } from 'next';

import prisma from './libs/prismadb';
import { isDemoMode } from './libs/demo';
import { listingPath } from './libs/listingAddress';
import { publicListingWhere } from './libs/listingVisibility';
import { siteUrl } from './libs/siteUrl';

export const dynamic = 'force-dynamic';

// Pages for search engines to find: hidden and archived homes are left out
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    if (isDemoMode()) return [];
    const homes = await prisma.listing.findMany({
        where: publicListingWhere,
        select: { id: true, title: true, slug: true },
        orderBy: { createdAt: 'asc' },
    });
    const paths = ['/', ...homes.map(listingPath), '/about', '/faq', '/contact', '/check-in', '/terms', '/privacy'];
    return paths.map((path) => ({ url: `${siteUrl()}${path === '/' ? '' : path}` }));
}
