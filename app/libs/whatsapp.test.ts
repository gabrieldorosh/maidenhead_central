import { describe, expect, it } from 'vitest';

import { NO_WHATSAPP, validateWhatsApp, whatsappLink, whatsappNumber, whatsappOn } from './whatsapp';

const HOMES = [{ id: 'a', title: 'Stonefield Park & garden' }, { id: 'b', title: 'Edith Road' }];

// 07700 900xxx numbers are reserved by Ofcom for examples
describe('whatsappNumber', () => {
    it.each(['+44 7700 900123', '07700 900123', '0044 7700 900123', '+44 (0)7700 900123', '447700900123'])('reads %s', (raw) => {
        expect(whatsappNumber(raw)).toBe('447700900123');
    });

    it('reads numbers from other countries', () => {
        expect(whatsappNumber('+1 (202) 555-0123')).toBe('12025550123');
    });

    it.each(['', '   ', 'to be added', '12345', '07700 90012', '07700 9001234', 'call 07700 900123'])('ignores "%s"', (raw) => {
        expect(whatsappNumber(raw)).toBeNull();
    });
});

describe('whatsappLink', () => {
    const settings = { number: '07700 900123', homes: [{ listingId: 'b', number: '07700 900456' }] };

    it('fills in a first line about the home', () => {
        const url = new URL(whatsappLink(settings, HOMES[0])!);
        expect(url.origin + url.pathname).toBe('https://wa.me/447700900123');
        expect(url.searchParams.get('text')).toBe('Hi, I have a question about Stonefield Park & garden');
    });

    it("uses a home's own number", () => {
        expect(whatsappLink(settings, HOMES[1])).toContain('wa.me/447700900456?');
    });

    it('uses the shared number and a general first line without a home', () => {
        const url = new URL(whatsappLink(settings)!);
        expect(url.pathname).toBe('/447700900123');
        expect(url.searchParams.get('text')).toBe('Hi, I have a question about staying with you');
    });

    it('shows only for homes with a number when there is no shared one', () => {
        const own = { ...settings, number: null };
        expect(whatsappLink(own)).toBeNull();
        expect(whatsappLink(own, HOMES[0])).toBeNull();
        expect(whatsappLink(own, HOMES[1])).not.toBeNull();
        expect(whatsappOn(own)).toBe(true);
        expect(whatsappOn(NO_WHATSAPP)).toBe(false);
    });
});

describe('validateWhatsApp', () => {
    it('keeps numbers as typed, and leaves out empty ones and unknown homes', () => {
        expect(validateWhatsApp({
            number: ' 07700 900123 ',
            homes: [{ listingId: 'a', number: ' ' }, { listingId: 'b', number: '07700 900456' }, { listingId: 'gone', number: '07700 900789' }],
        }, HOMES)).toEqual({ ok: true, settings: { number: '07700 900123', homes: [{ listingId: 'b', number: '07700 900456' }] } });
    });

    it('allows no number at all', () => {
        expect(validateWhatsApp({ number: '', homes: [] }, HOMES)).toEqual({ ok: true, settings: { number: null, homes: [] } });
    });

    it('says which number is wrong', () => {
        const result = validateWhatsApp({ number: '', homes: [{ listingId: 'b', number: '0770' }] }, HOMES);
        expect(result.ok ? '' : result.error).toContain('for Edith Road');
        expect(validateWhatsApp({ number: 7700900123, homes: [] }, HOMES).ok).toBe(false);
        expect(validateWhatsApp({ number: '07700 900123', homes: [null] }, HOMES).ok).toBe(true);
        expect(validateWhatsApp(null, HOMES).ok).toBe(false);
    });
});
