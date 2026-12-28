import { describe, expect, it } from 'vitest';

import { createBookingDecisionEmail, createBookingRequestEmail, createRequestReceivedEmail } from './emailTemplates';

const xss = `<img src=x onerror="alert(1)">`;

describe('booking emails escape guest input', () => {
    it('request email to the host', () => {
        const html = createBookingRequestEmail({
            listing: { title: 'Stonefield Park' },
            guest: { name: xss, email: 'jane@example.com', phone: '+44 7700 900123' },
            booking: {
                checkInDate: 'Wednesday 10 March 2027',
                checkOutDate: 'Saturday 13 March 2027',
                nights: 3,
                totalPrice: 450,
                guestCount: 2,
            },
            message: `Hi </div>${xss}`,
        });

        expect(html).not.toContain(xss);
        expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
        expect(html).toContain('Stonefield Park');
        expect(html).toContain('450');
        expect(html).toMatch(/href="[^"]+\/bookings"[^>]*>Accept or decline/);
        expect(html).toContain('href="tel:+447700900123"');
    });

    it('request received email to the guest', () => {
        const html = createRequestReceivedEmail({
            guestName: xss, listingTitle: 'Stonefield Park', imageSrc: '/demo/cover.jpg', checkInDate: 'Wed 10 March 2027', checkOutDate: 'Sat 13 March 2027',
            nights: 3, guestCount: 1, totalPrice: 450, extras: [{ name: 'Cot', amount: 15 }, { name: xss, amount: 1 }],
        });
        expect(html).not.toContain(xss);
        expect(html).toContain('3 nights, 1 guest');
        expect(html).toContain('Cot, ');
        expect(html).toContain('£450');
        expect(html).toContain("Your stay isn't booked until then");
    });

    it.each(['ACCEPTED', 'DECLINED', 'CANCELLED'] as const)('decision email (%s) to the guest', (status) => {
        const html = createBookingDecisionEmail({
            guestName: xss,
            listingTitle: 'Stonefield Park',
            checkInDate: 'Wednesday 10 March 2027',
            checkOutDate: 'Saturday 13 March 2027',
            nights: 3,
            guestCount: 2,
            totalPrice: 450,
            status,
            hostMessage: xss,
        });

        expect(html).not.toContain(xss);
        expect(html).toContain('&lt;img');
        // Only an accepted booking has something to pay
        expect(html.includes('£450')).toBe(status === 'ACCEPTED');
    });

    it('decision email leaves out the host message block when there is none', () => {
        const html = createBookingDecisionEmail({
            guestName: 'Jane',
            listingTitle: 'Stonefield Park',
            checkInDate: 'a',
            checkOutDate: 'b',
            nights: 3,
            guestCount: 2,
            totalPrice: 450,
            status: 'ACCEPTED',
            hostMessage: null,
        });
        expect(html).not.toContain('background: #f3f7fd');
    });
});
