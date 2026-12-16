import { describe, expect, it } from 'vitest';

import { createCleanerScheduleEmail } from './cleanerEmails';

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
