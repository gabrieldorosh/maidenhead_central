import { describe, expect, it } from 'vitest';

import { decryptDoorCode, encryptDoorCode, generateDoorCode, normaliseDoorCode } from './doorCode';

const secret = 'test-secret-that-is-long-enough';

describe('generateDoorCode', () => {
    it('makes 4-digit codes by default', () => {
        for (let i = 0; i < 500; i++) expect(generateDoorCode()).toMatch(/^\d{4}$/);
    });

    it('supports other lengths', () => {
        expect(generateDoorCode(6)).toMatch(/^\d{6}$/);
    });

    it('never produces easy codes', () => {
        const weak = new Set(['0000', '1111', '9999', '1234', '2345', '6789', '4321', '9876']);
        for (let i = 0; i < 3000; i++) expect(weak.has(generateDoorCode())).toBe(false);
    });
});

describe('normaliseDoorCode', () => {
    it.each([
        ['1234', '1234'],
        [' 12 34 ', '1234'],
        ['12-34', '1234'],
        ['ab12', 'AB12'],
        ['123', '123'],
        ['123456789012', '123456789012'],
    ])('accepts %j as %s', (input, expected) => {
        expect(normaliseDoorCode(input)).toBe(expected);
    });

    it.each(['12', '1234567890123', '12#4', '', '    ', null, 1234, undefined])('rejects %j', (input) => {
        expect(normaliseDoorCode(input)).toBeNull();
    });
});

describe('door code encryption', () => {
    it('round-trips', () => {
        const stored = encryptDoorCode('4827', secret);
        expect(stored).toMatch(/^v1:/);
        expect(stored).not.toContain('4827');
        expect(decryptDoorCode(stored, secret)).toBe('4827');
    });

    it('uses a fresh IV each time', () => {
        expect(encryptDoorCode('4827', secret)).not.toBe(encryptDoorCode('4827', secret));
    });

    it('fails with the wrong secret', () => {
        const stored = encryptDoorCode('4827', secret);
        expect(() => decryptDoorCode(stored, 'a-different-secret-entirely')).toThrow();
    });

    it('detects tampering', () => {
        const [v, iv, tag, data] = encryptDoorCode('4827', secret).split(':');
        const flipped = Buffer.from(data, 'base64');
        flipped[0] ^= 1;
        expect(() => decryptDoorCode([v, iv, tag, flipped.toString('base64')].join(':'), secret)).toThrow();
    });

    it('refuses to run without a proper secret', () => {
        expect(() => encryptDoorCode('4827', undefined)).toThrow(/DOOR_CODE_SECRET/);
        expect(() => encryptDoorCode('4827', 'short')).toThrow(/DOOR_CODE_SECRET/);
    });

    it('rejects unknown formats', () => {
        expect(() => decryptDoorCode('4827', secret)).toThrow(/format/);
    });
});
