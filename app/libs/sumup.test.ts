import { afterEach, describe, expect, it, vi } from 'vitest';

import { cardPaymentsOn, createCheckout, getCheckout, getSumUpConfig } from './sumup';

const on = { SUMUP_API_KEY: 'sup_sk_x', SUMUP_MERCHANT_CODE: 'MTEST' };

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('SumUp settings', () => {
    it('is off until both the key and the merchant code are set', () => {
        expect(cardPaymentsOn({})).toBe(false);
        expect(cardPaymentsOn({ SUMUP_API_KEY: 'sup_sk_x', SUMUP_MERCHANT_CODE: ' ' })).toBe(false);
        expect(cardPaymentsOn(on)).toBe(true);
    });

    it('only sends the key to SumUp, or a local stand-in for tests', () => {
        expect(getSumUpConfig(on)?.baseUrl).toBe('https://api.sumup.com');
        expect(getSumUpConfig({ ...on, SUMUP_API_URL: 'https://elsewhere.test' })?.baseUrl).toBe('https://api.sumup.com');
        expect(getSumUpConfig({ ...on, SUMUP_API_URL: 'http://localhost:4011' })?.baseUrl).toBe('http://localhost:4011');
    });
});

describe('SumUp calls', () => {
    const stub = (status: number, body: object = {}) => {
        vi.stubEnv('SUMUP_API_KEY', on.SUMUP_API_KEY);
        vi.stubEnv('SUMUP_MERCHANT_CODE', on.SUMUP_MERCHANT_CODE);
        const fetchMock = vi.fn(async (..._args: [string, RequestInit]) => new Response(JSON.stringify(body), { status }));
        vi.stubGlobal('fetch', fetchMock);
        return fetchMock;
    };

    it('asks for a hosted page in pounds', async () => {
        const fetchMock = stub(201, { id: 'c1' });
        await createCheckout({
            reference: 'R-1', amount: 707.57, description: 'Stay', validUntil: new Date('2027-01-01T10:30:00Z'),
            redirectUrl: 'https://example.test/pay/t', returnUrl: 'https://example.test/api/pay/t/sumup',
        });
        const [url, options] = fetchMock.mock.calls[0];
        expect(url).toBe('https://api.sumup.com/v0.1/checkouts');
        expect(JSON.parse(String(options.body))).toMatchObject({
            checkout_reference: 'R-1', amount: 707.57, currency: 'GBP', merchant_code: 'MTEST',
            valid_until: '2027-01-01T10:30:00.000Z', hosted_checkout: { enabled: true },
        });
    });

    it('treats a missing checkout as gone, and other failures as errors', async () => {
        stub(404);
        expect(await getCheckout('c1')).toBeNull();
        stub(500);
        await expect(getCheckout('c1')).rejects.toThrow('500');
    });
});
