import { describe, expect, it } from 'vitest';

import { buildPeriod, browserName, change, countByDate, countryName, deviceName, homePaths, nameRows, pageName, readPeriod, sourceName, span, spread } from './traffic';

const NOW = new Date('2027-03-02T10:00:00Z');
const homes = [
    { id: 'a'.repeat(24), title: 'Stonefield Park', slug: null, oldSlugs: ['stonefield'] },
    { id: 'b'.repeat(24), title: 'Edith Road', slug: 'big-house', oldSlugs: [] },
];

describe('periods', () => {
    it('falls back to 30 days', () => {
        expect(readPeriod('90')).toBe('90');
        expect(readPeriod('5')).toBe('30');
        expect(readPeriod()).toBe('30');
    });

    it('compares days with as many just before', () => {
        const { current, previous } = buildPeriod('7', NOW);
        expect(current).toEqual(['2027-02-24', '2027-02-25', '2027-02-26', '2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']);
        expect([previous![0], previous![6]]).toEqual(['2027-02-17', '2027-02-23']);
        expect(span(current, NOW)).toEqual({ since: '2027-02-24', until: '2027-03-02' });
    });

    it('goes by month for a year, up to today', () => {
        const { current, previous } = buildPeriod('year', NOW);
        expect(current).toHaveLength(12);
        expect([current[0], current[11]]).toEqual(['2026-04', '2027-03']);
        expect(previous).toBeNull();
        expect(span(current, NOW)).toEqual({ since: '2026-04-01', until: '2027-03-02' });
    });
});

describe('totals', () => {
    it('fills days without visits, and leaves out days outside the period', () => {
        const rows = [{ at: '2027-03-01T00:00:00.000Z', n: 4 }, { at: '2027-02-01T00:00:00.000Z', n: 9 }];
        expect(spread(['2027-02-28', '2027-03-01'], rows, (r) => r.at, (r) => r.n)).toEqual([0, 4]);
        expect(spread(['2027-02', '2027-03'], rows, (r) => r.at, (r) => r.n)).toEqual([9, 4]);
    });

    it('counts requests by UK day', () => {
        expect(countByDate(['2027-06-01', '2027-06-02'], [new Date('2027-06-01T23:30:00Z')])).toEqual([0, 1]);
    });

    it('has no change from nothing', () => {
        expect(change(5, 4)).toBe(0.25);
        expect(change(5, 0)).toBeNull();
    });

    it('adds up rows with the same name', () => {
        const rows = [
            { host: 'www.google.com', visitors: 5 }, { host: 'instagram.com', visitors: 6 }, { host: 'google.co.uk', visitors: 3 },
            { host: 'www.maidenheadcentral.com', visitors: 50 },
        ];
        expect(nameRows(rows, (row) => sourceName(row.host))).toEqual([{ label: 'Google', count: 8 }, { label: 'Instagram', count: 6 }]);
    });
});

describe('names', () => {
    it('names where visitors came from', () => {
        expect(['', 'l.instagram.com', 'www.airbnb.co.uk', 'www.visitmaidenhead.com', 'notgoogle.com', 'Others'].map(sourceName))
            .toEqual(['Direct or unknown', 'Instagram', 'Airbnb', 'visitmaidenhead.com', 'notgoogle.com', 'Other websites']);
        expect(sourceName('accounts.google.com')).toBeNull(); // logging in
    });

    it('names devices, browsers and countries', () => {
        expect(['Mobile Safari', 'Chrome', ''].map(browserName)).toEqual(['Safari', 'Chrome', 'Other']);
        expect(['mobile', 'desktop', ''].map(deviceName)).toEqual(['Phone', 'Computer', 'Other']);
        expect(['GB', 'Others', ''].map(countryName)).toEqual(['United Kingdom', 'Other countries', 'Unknown']);
    });

    it('names guest pages and leaves out the host area', () => {
        const names = ['/', '/faq/', '/listings/stonefield', `/listings/${homes[1].id}`, '/listings/big-house'].map((path) => pageName(path, homes));
        expect(names).toEqual(['Home page', 'FAQs', 'Stonefield Park', 'Edith Road', 'Edith Road']);
        for (const path of ['/bookings', '/listings/big-house/manage', '/listings/gone', 'Others', undefined]) expect(pageName(path, homes)).toBeNull();
    });

    it('knows every address a home has had', () => {
        expect(homePaths(homes[0])).toEqual(['/listings/stonefield-park', '/listings/stonefield', `/listings/${homes[0].id}`]);
    });
});
