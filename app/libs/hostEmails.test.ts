import { describe, expect, it } from 'vitest';

import {
    createCheckCardPaymentEmail, createDoorCodeMayStillSendEmail, createDoubleBookingEmail, createEnquiryEmail, createNewHostEmail,
    createNewLoginEmail, createNewReviewEmail, createNoDoorCodeEmail, createPaidByCardEmail, createPaymentOverdueEmail,
} from './hostEmails';

const XSS = '<img src=x onerror=alert(1)>';
const startDate = new Date('2027-01-11T00:00:00Z');
const endDate = new Date('2027-01-14T00:00:00Z');
const stay = { guestName: XSS, listingTitle: XSS, startDate, endDate, reference: 'MC2BB01112M', amount: 462 };

const emails = {
    paid: createPaidByCardEmail(stay),
    check: createCheckCardPaymentEmail({ ...stay, why: 'but the booking was already paid', transactionCode: 'TAAA1' }),
    overdue: createPaymentOverdueEmail({ ...stay, dueAt: startDate, guestEmail: 'sam@example.test', guestPhone: '07700 900002' }),
    double: createDoubleBookingEmail(XSS, [{ startDate, endDate }]),
    doorCode: createDoorCodeMayStillSendEmail(XSS),
    noCode: createNoDoorCodeEmail(XSS, XSS),
    login: createNewLoginEmail(XSS),
    host: createNewHostEmail({ name: XSS, email: 'new@example.test' }, XSS),
    review: createNewReviewEmail({ name: XSS, rating: 5, text: XSS, listingTitle: XSS, reviewUrl: 'https://example.test/#reviews' }),
    enquiry: createEnquiryEmail({ name: XSS, email: 'sam@example.test', phone: null, message: XSS, listingTitle: XSS }),
};

describe('host emails', () => {
    it.each(Object.entries(emails))('%s uses the shared layout and escapes what people typed', (_name, html) => {
        expect(html).toContain('alt="Maidenhead Central"');
        expect(html).not.toContain('<img src=x');
        expect(html).not.toContain('undefined');
    });

    it('says who paid, how much and for which stay', () => {
        for (const text of ['£462', 'MC2BB01112M', 'Monday, 11 January 2027', 'marked as paid', '/bookings']) expect(emails.paid).toContain(text);
        for (const text of ['£462', 'TAAA1', 'already paid', 'refund it']) expect(emails.check).toContain(text);
    });

    it('gives the ways to reach a guest who has not paid', () => {
        expect(emails.overdue).toContain('href="tel:07700900002"');
        expect(emails.overdue).toContain('href="mailto:sam@example.test"');
    });

    it('leaves out a phone number that was not given', () => {
        expect(emails.enquiry).not.toContain('Phone');
    });
});
