import { describe, expect, it, vi } from 'vitest';

import { areaFromLookup, extractPostcode, lookupArea } from './approxArea';

describe('extractPostcode', () => {
    it('finds a UK postcode in a multi-line address', () => {
        expect(extractPostcode('1 Test Street\nMaidenhead\nsl6 1aa')).toBe('SL6 1AA');
        expect(extractPostcode('Flat 2, SL61AA')).toBe('SL6 1AA');
        expect(extractPostcode('No postcode here')).toBeNull();
        expect(extractPostcode(null)).toBeNull();
    });
});

describe('areaFromLookup', () => {
    it('names the ward and town and rounds the point', () => {
        const area = areaFromLookup({ latitude: 51.52731, longitude: -0.71842, admin_ward: 'Belmont', admin_district: 'Windsor and Maidenhead' });
        expect(area).toEqual({ areaName: 'Belmont, Maidenhead', areaLat: 51.525, areaLng: -0.72 });
    });
    it('gives nothing without coordinates', () => {
        expect(areaFromLookup({ latitude: null, longitude: null, admin_ward: 'Belmont' })).toBeNull();
    });
});

describe('lookupArea', () => {
    it('returns null when the lookup fails', async () => {
        const failing = vi.fn().mockRejectedValue(new Error('offline'));
        expect(await lookupArea('SL6 1AA', failing as unknown as typeof fetch)).toBeNull();
    });
    it('uses postcodes.io', async () => {
        const ok = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: { latitude: 51.5, longitude: -0.7, admin_ward: 'Oldfield', admin_district: 'Windsor and Maidenhead' } }) });
        expect(await lookupArea('x SL6 1AA', ok as unknown as typeof fetch)).toEqual({ areaName: 'Oldfield, Maidenhead', areaLat: 51.5, areaLng: -0.7 });
        expect(ok.mock.calls[0][0]).toBe('https://api.postcodes.io/postcodes/SL6%201AA');
    });
});
