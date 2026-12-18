import { describe, expect, it } from 'vitest';

import { feedHost, MAX_EXTRA_FEEDS, toPublicFeed, validateNewFeed } from './calendarFeeds';

const BOOKING = 'https://admin.booking.com/hotel/hoteladmin/ical.html?t=SECRET-TOKEN';
const AIRBNB = 'https://www.airbnb.co.uk/calendar/ical/123.ics?s=abc';

describe('validateNewFeed', () => {
    it('accepts a named feed from an allowed provider', () => {
        expect(validateNewFeed({ name: ' Booking.com ', url: ` ${BOOKING} ` }, [AIRBNB], 0)).toEqual({ ok: true, name: 'Booking.com', url: BOOKING });
    });

    it('needs a short name', () => {
        expect(validateNewFeed({ name: '', url: BOOKING }, [], 0)).toMatchObject({ ok: false, error: expect.stringMatching(/name/) });
        expect(validateNewFeed({ name: 'x'.repeat(41), url: BOOKING }, [], 0)).toMatchObject({ ok: false });
    });

    it('only accepts https links from known calendar providers', () => {
        expect(validateNewFeed({ name: 'X', url: 'https://evil.example/cal.ics' }, [], 0)).toMatchObject({ ok: false });
        expect(validateNewFeed({ name: 'X', url: 'http://admin.booking.com/x.ics' }, [], 0)).toMatchObject({ ok: false });
    });

    it('refuses a calendar that is already connected, even with a different token', () => {
        const sameAirbnb = 'https://www.airbnb.co.uk/calendar/ical/123.ics?s=new-token';
        expect(validateNewFeed({ name: 'Airbnb again', url: sameAirbnb }, [AIRBNB], 0)).toMatchObject({ ok: false, error: expect.stringMatching(/already connected/) });
    });

    it('limits how many extra feeds a home can have', () => {
        expect(validateNewFeed({ name: 'X', url: BOOKING }, [], MAX_EXTRA_FEEDS)).toMatchObject({ ok: false, error: expect.stringMatching(/up to/) });
    });
});

describe('feed details for admin pages', () => {
    it('shows the provider host but never the URL or its token', () => {
        expect(feedHost(AIRBNB)).toBe('airbnb.co.uk');
        const shown = toPublicFeed({ id: 'f1', name: 'Booking.com', url: BOOKING, lastSyncAt: null, lastSyncSummary: null, lastSyncError: null, lastSyncErrorAt: null });
        expect(shown).toMatchObject({ id: 'f1', name: 'Booking.com', host: 'admin.booking.com' });
        expect(JSON.stringify(shown)).not.toContain('SECRET-TOKEN');
        expect(shown).not.toHaveProperty('url');
    });
});
