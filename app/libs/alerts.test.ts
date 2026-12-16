import { describe, expect, it } from 'vitest';

import { alertRecipients, buildAlertHtml, describeError, redact } from './alerts';

describe('alertRecipients', () => {
    it('prefers ALERT_EMAILS, then ADMIN_EMAILS', () => {
        expect(alertRecipients({ ALERT_EMAILS: 'a@example.com, b@example.com', ADMIN_EMAILS: 'c@example.com' }))
            .toEqual(['a@example.com', 'b@example.com']);
        expect(alertRecipients({ ADMIN_EMAILS: 'c@example.com' })).toEqual(['c@example.com']);
    });

    it('drops blanks and invalid addresses', () => {
        expect(alertRecipients({ ALERT_EMAILS: ' , not-an-email, ok@example.com,' })).toEqual(['ok@example.com']);
        expect(alertRecipients({})).toEqual([]);
    });
});

describe('redact', () => {
    it('hides calendar feed tokens', () => {
        expect(redact('GET https://www.airbnb.co.uk/calendar/ical/123.ics?s=abcdef123 failed'))
            .toBe('GET https://www.airbnb.co.uk/calendar/ical/123.ics?s=[redacted] failed');
        expect(redact('https://admin.booking.com/ical.html?t=xyz&lang=en')).toBe('https://admin.booking.com/ical.html?t=[redacted]&lang=en');
    });

    it('hides database credentials and API keys', () => {
        expect(redact('mongodb+srv://user:p4ss@cluster0.example.net/db')).toBe('mongodb+srv://[redacted]@cluster0.example.net/db');
        expect(redact('key re_AbCdEf123456789 rejected')).toBe('key re_[redacted] rejected');
    });

    it('leaves ordinary text alone', () => {
        expect(redact('Stonefield Park: Request failed with status code 404')).toBe('Stonefield Park: Request failed with status code 404');
    });
});

describe('describeError', () => {
    it('handles errors, strings and objects', () => {
        expect(describeError(new Error('boom'))).toBe('boom');
        expect(describeError('plain')).toBe('plain');
        expect(describeError({ code: 42 })).toBe('{"code":42}');
        const circular: Record<string, unknown> = {};
        circular.self = circular;
        expect(typeof describeError(circular)).toBe('string');
    });
});

describe('buildAlertHtml', () => {
    it('escapes and redacts details', () => {
        const html = buildAlertHtml('Sync <failed>', ['<script>x</script> https://x.airbnb.com/a.ics?s=secret']);
        expect(html).toContain('Sync &lt;failed&gt;');
        expect(html).not.toContain('<script>');
        expect(html).not.toContain('secret');
    });
});
