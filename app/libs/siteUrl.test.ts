import { describe, expect, it } from 'vitest';

import { siteUrl } from './siteUrl';

describe('siteUrl', () => {
    it('prefers NEXT_PUBLIC_SITE_URL, then NEXTAUTH_URL, without a trailing slash', () => {
        expect(siteUrl({ NEXT_PUBLIC_SITE_URL: 'https://demo.maidenheadcentral.com/', NEXTAUTH_URL: 'https://x.test' })).toBe('https://demo.maidenheadcentral.com');
        expect(siteUrl({ NEXTAUTH_URL: 'https://x.test/' })).toBe('https://x.test');
        expect(siteUrl({})).toBe('https://maidenhead-central.vercel.app');
    });
});
