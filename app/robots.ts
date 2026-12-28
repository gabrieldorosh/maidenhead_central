import type { MetadataRoute } from 'next';

import { isDemoMode } from './libs/demo';
import { siteUrl } from './libs/siteUrl';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
    // The demo copy (#88) stays out of search results
    if (isDemoMode()) return { rules: { userAgent: '*', disallow: '/' } };
    return {
        rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/pay/', '/review/'] },
        sitemap: `${siteUrl()}/sitemap.xml`,
    };
}
