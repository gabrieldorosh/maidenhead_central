import { randomBytes } from 'crypto';

// Builds the iCal feed that Airbnb and other platforms import, so dates
// booked on this website are blocked there too (#44).

export function generateExportToken(): string {
    return randomBytes(32).toString('hex');
}

export function isWellFormedExportToken(value: string): boolean {
    return /^[a-f0-9]{64}$/.test(value);
}

// Reservations store the guest's chosen day as a timestamp at local midnight,
// so read the calendar date in UK time (otherwise summer dates shift a day).
const londonDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
});

function icalDate(date: Date): string {
    return londonDate.format(date).replace(/-/g, '');
}

function icalTimestamp(date: Date): string {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export interface ExportReservation {
    id: string;
    startDate: Date;
    endDate: Date;
}

export function buildIcalFeed(
    listing: { id: string; title: string },
    reservations: ExportReservation[],
    now: Date = new Date()
): string {
    const stamp = icalTimestamp(now);
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Maidenhead Central//Bookings//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
    ];

    for (const reservation of reservations) {
        const start = icalDate(reservation.startDate);
        let end = icalDate(reservation.endDate);
        // All-day events need DTEND after DTSTART
        if (end <= start) {
            const next = new Date(reservation.startDate.getTime() + 24 * 60 * 60 * 1000);
            end = icalDate(next);
        }

        lines.push(
            'BEGIN:VEVENT',
            `UID:${reservation.id}-${listing.id}@maidenhead-central`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${start}`,
            `DTEND;VALUE=DATE:${end}`,
            // No guest details: whoever has the URL can read the feed
            'SUMMARY:Reserved',
            'TRANSP:OPAQUE',
            'END:VEVENT'
        );
    }

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
}
