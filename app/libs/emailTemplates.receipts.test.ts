import { describe, expect, it } from 'vitest';

import { createBookingDecisionEmail, createPaymentReceiptEmail } from './emailTemplates';

const xss = `<img src=x onerror="alert(1)">`;
const stay = {
    guestName: 'Jane',
    listingTitle: 'Stonefield Park',
    checkInDate: 'Tuesday 20 July 2027',
    checkOutDate: 'Friday 23 July 2027',
    nights: 3,
    guestCount: 2,
};

describe('payment receipt email (#60)', () => {
    it('shows the amount, date, reference and stay', () => {
        const html = createPaymentReceiptEmail({ ...stay, amount: 450, reference: 'MC-7K3P9Q', paidOn: 'Monday 5 July 2027' });
        for (const text of ['Payment received', '£450', 'Monday 5 July 2027', 'MC-7K3P9Q', 'Stonefield Park', 'Tuesday 20 July 2027', 'Friday 23 July 2027', 'door code']) {
            expect(html).toContain(text);
        }
    });

    it('leaves out the reference row when there is none', () => {
        expect(createPaymentReceiptEmail({ ...stay, amount: 450, paidOn: 'x' })).not.toContain('Booking reference');
    });

    it('escapes guest-supplied text', () => {
        const html = createPaymentReceiptEmail({ ...stay, guestName: xss, amount: 1, paidOn: 'x' });
        expect(html).not.toContain(xss);
        expect(html).toContain('&lt;img');
    });
});

describe('cancellation email after payment (#60)', () => {
    const base = { ...stay, totalPrice: 450, status: 'CANCELLED' as const };

    it('tells the guest what they paid and that the host will arrange the refund', () => {
        const html = createBookingDecisionEmail({ ...base, paidAmount: 450 });
        expect(html).toContain('you paid £450');
        expect(html).toContain('contact you about your refund');
    });

    it('says nothing about payment when the guest had not paid', () => {
        expect(createBookingDecisionEmail({ ...base, paidAmount: null })).not.toContain('About your payment');
    });

    it('only adds the payment note to cancellations', () => {
        expect(createBookingDecisionEmail({ ...base, status: 'DECLINED', paidAmount: 450 })).not.toContain('About your payment');
    });
});
