import { describe, expect, it } from 'vitest';

import { createCleanerAllocationEmail, createCleanerScheduleEmail } from './cleanerEmails';

const titles = { A: 'Stonefield Park', B: '<b>Edith</b> Road' };
const url = 'https://example.com/cleaning';

describe('cleaner schedule email', () => {
    it('lists the whole schedule the first time', () => {
        const html = createCleanerScheduleEmail({
            name: 'Sam',
            titles,
            scheduleUrl: url,
            firstSchedule: [{ listingId: 'A', checkOut: '2027-07-04', nextCheckIn: '2027-07-04', sameDay: true }],
        });
        expect(html).toContain('Hi Sam');
        expect(html).toContain('Upcoming cleans');
        expect(html).toContain('Sun 4 Jul');
        expect(html).toContain('Stonefield Park');
        expect(html).toContain('same day');
    });

    it('lists only changes afterwards and escapes property names', () => {
        const html = createCleanerScheduleEmail({
            name: null,
            titles,
            scheduleUrl: url,
            changes: {
                added: [{ listingId: 'B', checkOut: '2027-07-20', nextCheckIn: null, sameDay: false }],
                removed: [{ listingId: 'A', checkOut: '2027-07-15', nextCheckIn: null, sameDay: false }],
                changed: [],
            },
        });
        expect(html).toContain('Hi there');
        expect(html).toContain('New cleans');
        expect(html).toContain('Cancelled cleans');
        expect(html).not.toContain('Next arrival changed');
        expect(html).not.toContain('<b>Edith</b>');
        expect(html).toContain('&lt;b&gt;Edith&lt;/b&gt; Road');
    });

    it('contains no guest details', () => {
        const html = createCleanerScheduleEmail({ name: 'Sam', titles, scheduleUrl: url, firstSchedule: [] });
        expect(html).toContain('No cleans are booked yet');
        expect(html).not.toMatch(/guest name|phone|@example\.com(?!\/cleaning)/i);
    });
});

describe('createCleanerAllocationEmail', () => {
    it('lists the cleans with notes and refresh cleans, escaped', () => {
        const html = createCleanerAllocationEmail({
            name: 'Cleo',
            titles: { A: 'Edith Road' },
            scheduleUrl: 'https://example.com/cleaning',
            period: 'the next 7 days',
            cleans: [
                { listingId: 'A', checkOut: '2027-07-08', nextCheckIn: null, sameDay: false, kind: 'refresh', note: '<b>Towels</b>' },
                { listingId: 'A', checkOut: '2027-07-16', nextCheckIn: '2027-07-16', sameDay: true },
            ],
        });
        for (const text of ['Hi Cleo', 'the next 7 days', 'Edith Road', 'refresh clean', 'same day', '&lt;b&gt;Towels&lt;/b&gt;']) {
            expect(html).toContain(text);
        }
        expect(html).not.toContain('<b>Towels</b>');
    });

    it('says when there are none', () => {
        const html = createCleanerAllocationEmail({ name: null, titles: {}, scheduleUrl: 'x', period: 'the next 30 days', cleans: [] });
        expect(html).toContain('no cleans for the next 30 days');
    });
});
