'use client';

import { Analytics } from '@vercel/analytics/next';

// Payment links are private to the guest, so those pages aren't counted
const SiteAnalytics = () => (
    <Analytics beforeSend={(event) => (/^\/(pay|review)\//.test(new URL(event.url).pathname) ? null : event)} />
);

export default SiteAnalytics;
