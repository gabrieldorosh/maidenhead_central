import { describe, expect, it } from 'vitest';

import { whatsappLink, whatsappNumber } from './whatsapp';

// 07700 900xxx numbers are reserved by Ofcom for examples
describe('whatsappNumber', () => {
    it.each(['+44 7700 900123', '07700 900123', '0044 7700 900123', '+44 (0)7700 900123', '447700900123'])('reads %s', (raw) => {
        expect(whatsappNumber(raw)).toBe('447700900123');
    });

    it.each(['', '   ', 'to be added', '12345'])('ignores "%s"', (raw) => {
        expect(whatsappNumber(raw)).toBeNull();
    });
});

describe('whatsappLink', () => {
    it('fills in a first line about the home', () => {
        const url = new URL(whatsappLink('Stonefield Park & garden', '07700 900123')!);
        expect(url.origin + url.pathname).toBe('https://wa.me/447700900123');
        expect(url.searchParams.get('text')).toBe('Hi, I have a question about Stonefield Park & garden');
    });

    it('has a general first line without a home', () => {
        const url = new URL(whatsappLink(null, '07700 900123')!);
        expect(url.searchParams.get('text')).toBe('Hi, I have a question about staying with you');
    });

    it('gives no link without a number', () => {
        expect(whatsappLink('Stonefield Park', '')).toBeNull();
    });
});
