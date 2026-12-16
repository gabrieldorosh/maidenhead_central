import { afterEach, describe, expect, it, vi } from 'vitest';

import { assertAllowedIcsUrl, ICS_URL_ERROR, isAllowedIcsUrl } from './icsUrl';

describe('isAllowedIcsUrl', () => {
    afterEach(() => vi.unstubAllEnvs());

    it.each([
        'https://www.airbnb.co.uk/calendar/ical/12345.ics?s=abc',
        'https://www.airbnb.com/calendar/ical/12345.ics?s=abc',
        'https://airbnb.com.au/calendar/ical/1.ics',
        'https://admin.booking.com/hotel/hoteladmin/ical.html?t=abc',
        'https://ical.booking.com/v1/export?t=abc',
        'https://www.vrbo.com/icalendar/abc.ics',
        'https://calendar.google.com/calendar/ical/x%40group.calendar.google.com/private-abc/basic.ics',
        '  https://www.airbnb.co.uk/calendar/ical/1.ics  ',
    ])('allows %s', (url) => {
        expect(isAllowedIcsUrl(url)).toBe(true);
    });

    it.each([
        ['plain http', 'http://www.airbnb.com/calendar/ical/1.ics'],
        ['cloud metadata IP', 'https://169.254.169.254/latest/meta-data'],
        ['localhost', 'https://localhost/calendar.ics'],
        ['private IP', 'https://10.0.0.5/calendar.ics'],
        ['lookalike suffix', 'https://airbnb.com.evil.io/calendar.ics'],
        ['lookalike prefix', 'https://evilairbnb.com/calendar.ics'],
        ['other host containing "booking.com"', 'https://notbooking.com/ical'],
        ['credentials in URL', 'https://user:pass@www.airbnb.com/calendar/ical/1.ics'],
        ['custom port', 'https://www.airbnb.com:8443/calendar/ical/1.ics'],
        ['file URL', 'file:///etc/passwd'],
        ['javascript URL', 'javascript:alert(1)'],
        ['not a URL', 'calendar.ics'],
        ['empty', ''],
        ['too long', 'https://www.airbnb.com/' + 'a'.repeat(2100)],
    ])('rejects %s', (_name, url) => {
        expect(isAllowedIcsUrl(url)).toBe(false);
    });

    it.each([null, undefined, 42, {}, ['https://www.airbnb.com/x']])('rejects non-string %j', (value) => {
        expect(isAllowedIcsUrl(value)).toBe(false);
    });

    it('allows extra hosts from ICS_ALLOWED_HOSTS', () => {
        vi.stubEnv('ICS_ALLOWED_HOSTS', ' ical.example.com , Other.Example.org ');
        expect(isAllowedIcsUrl('https://ical.example.com/feed.ics')).toBe(true);
        expect(isAllowedIcsUrl('https://other.example.org/feed.ics')).toBe(true);
        expect(isAllowedIcsUrl('https://sub.ical.example.com/feed.ics')).toBe(false);
        expect(isAllowedIcsUrl('http://ical.example.com/feed.ics')).toBe(false);
    });
});

describe('assertAllowedIcsUrl', () => {
    it('throws the user-facing error for a bad URL', () => {
        expect(() => assertAllowedIcsUrl('http://localhost/x')).toThrow(ICS_URL_ERROR);
    });

    it('passes a good URL', () => {
        expect(() => assertAllowedIcsUrl('https://www.airbnb.co.uk/calendar/ical/1.ics')).not.toThrow();
    });
});
