import { describe, expect, it } from 'vitest';

import { leavesPage } from './useUnsavedChangesWarning';

const here = 'https://maidenhead-central.vercel.app/listings/abc/manage';

describe('leavesPage', () => {
    it('warns for links to other pages, on this site or elsewhere', () => {
        expect(leavesPage('/listings', here)).toBe(true);
        expect(leavesPage('/listings/abc', here)).toBe(true);
        expect(leavesPage('https://example.com/', here)).toBe(true);
        expect(leavesPage('/listings/abc/manage?tab=2', here)).toBe(true);
    });

    it('ignores jump links within the page', () => {
        expect(leavesPage('#photos', here)).toBe(false);
        expect(leavesPage('/listings/abc/manage#calendar', here)).toBe(false);
    });

    it('ignores new tabs, downloads, modified clicks and non-web links', () => {
        expect(leavesPage('/listings', here, { target: '_blank' })).toBe(false);
        expect(leavesPage('/listings', here, { download: true })).toBe(false);
        expect(leavesPage('/listings', here, { modified: true })).toBe(false);
        expect(leavesPage('mailto:host@example.com', here)).toBe(false);
        expect(leavesPage('tel:+441234', here)).toBe(false);
        expect(leavesPage(null, here)).toBe(false);
    });

    it('treats an explicit _self target as the same tab', () => {
        expect(leavesPage('/listings', here, { target: '_self' })).toBe(true);
    });
});
