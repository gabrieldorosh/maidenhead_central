import { describe, expect, it } from 'vitest';

import { emptyRange, isRealDate, minStayLabel } from './dateRange';
import { safePath } from './safePath';

describe('date range helpers', () => {
    it('starts with nothing chosen', () => {
        const range = emptyRange();
        expect(isRealDate(range.startDate)).toBe(false);
        expect(isRealDate(range.endDate)).toBe(false);
    });
    it('uses one minimum stay wording', () => {
        expect(minStayLabel(2)).toBe('2-night minimum');
    });
});

describe('safePath', () => {
    it('keeps same-site paths', () => {
        expect(safePath('/trips')).toBe('/trips');
        expect(safePath('https://maidenhead-central.vercel.app/requests?tab=1')).toBe('/requests?tab=1');
    });
    it('never sends people to another site', () => {
        expect(safePath('//evil.example/x')).toBe('/x');
        expect(safePath('https://evil.example/')).toBe('/');
        expect(safePath(undefined)).toBe('/');
        expect(safePath('/login?callbackUrl=/x')).toBe('/');
    });
});
