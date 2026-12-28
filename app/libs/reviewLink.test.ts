import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { payToken } from './payLink';
import { requestIdFromReviewToken, reviewToken, reviewUrl } from './reviewLink';

const id = '6590aa0000000000000000a1';

describe('review links', () => {
    beforeEach(() => {
        vi.stubEnv('NEXTAUTH_SECRET', 'one');
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.test');
    });
    afterEach(() => vi.unstubAllEnvs());

    it('lead back to their booking', () => {
        expect(reviewUrl(id)).toBe(`https://example.test/review/${reviewToken(id)}`);
        expect(requestIdFromReviewToken(reviewToken(id))).toBe(id);
    });

    it("can't be made up, or be a payment link", () => {
        expect(requestIdFromReviewToken(id)).toBeNull();
        expect(requestIdFromReviewToken(undefined)).toBeNull();
        expect(requestIdFromReviewToken(reviewToken(id).replace('a1-', 'a2-'))).toBeNull();
        expect(requestIdFromReviewToken(payToken(id))).toBeNull();
    });
});
