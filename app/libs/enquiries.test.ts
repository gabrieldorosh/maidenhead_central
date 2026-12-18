import { describe, expect, it } from 'vitest';

import { validateEnquiry } from './enquiries';

const good = { name: ' Jane ', email: 'Jane@Example.test', phone: '', message: 'Is Stonefield free in May?', listingId: '' };

describe('validateEnquiry', () => {
    it('tidies a good enquiry', () => {
        expect(validateEnquiry(good)).toEqual({
            ok: true,
            value: { name: 'Jane', email: 'jane@example.test', phone: null, message: 'Is Stonefield free in May?', listingId: null },
        });
    });

    it('keeps a phone number and a real listing id', () => {
        const result = validateEnquiry({ ...good, phone: '+44 7700 900123', listingId: 'a'.repeat(24) });
        expect(result.ok && result.value).toMatchObject({ phone: '+44 7700 900123', listingId: 'a'.repeat(24) });
    });

    it('says what to fix', () => {
        expect(validateEnquiry({ ...good, name: '' })).toEqual({ ok: false, error: 'Enter your name' });
        expect(validateEnquiry({ ...good, email: 'nope' }).ok).toBe(false);
        expect(validateEnquiry({ ...good, phone: 'call me' }).ok).toBe(false);
        expect(validateEnquiry({ ...good, message: 'hi' }).ok).toBe(false);
        expect(validateEnquiry({ ...good, message: 'x'.repeat(4001) }).ok).toBe(false);
        expect(validateEnquiry(null).ok).toBe(false);
    });
});
