import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { payToken, payUrl, requestIdFromPayToken } from './payLink';

const id = '6590aa0000000000000000a1';

describe('payment links', () => {
    beforeEach(() => {
        vi.stubEnv('NEXTAUTH_SECRET', 'one');
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.test');
    });
    afterEach(() => vi.unstubAllEnvs());

    it('lead back to their booking', () => {
        expect(payUrl(id)).toBe(`https://example.test/pay/${payToken(id)}`);
        expect(requestIdFromPayToken(payToken(id))).toBe(id);
    });

    it("can't be made up, changed, or used on a site with another secret", () => {
        const token = payToken(id);
        expect(requestIdFromPayToken(id)).toBeNull();
        expect(requestIdFromPayToken(undefined)).toBeNull();
        expect(requestIdFromPayToken(token.replace('a1-', 'a2-'))).toBeNull();
        expect(requestIdFromPayToken(`${token}0`)).toBeNull();
        vi.stubEnv('NEXTAUTH_SECRET', 'two');
        expect(requestIdFromPayToken(token)).toBeNull();
    });
});
