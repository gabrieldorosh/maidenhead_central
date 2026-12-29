import { describe, expect, it } from 'vitest';

import { emailPhotoUrl, createBookingDecisionEmail, createCheckInEmail, createHostLockboxReminderEmail } from './emailTemplates';

const xss = `<img src=x onerror="alert(1)">`;
const decision = {
    guestName: 'Jane',
    listingTitle: 'Stonefield Park',
    checkInDate: 'Tuesday 20 July 2027',
    checkOutDate: 'Friday 23 July 2027',
    nights: 3,
    guestCount: 2,
    totalPrice: 450,
    status: 'ACCEPTED' as const,
};

describe('acceptance email payment block', () => {
    it('shows amount, reference and bank details', () => {
        const html = createBookingDecisionEmail({
            ...decision,
            payment: { reference: 'MC-7K3P9Q', bank: { accountName: 'A Host', sortCode: '12-34-56', accountNumber: '12345678' } },
        });
        for (const text of ['How to pay', 'MC-7K3P9Q', 'A Host', '12-34-56', '12345678', '£450']) {
            expect(html).toContain(text);
        }
    });

    it('asks the guest to wait for details when bank details are not configured', () => {
        const html = createBookingDecisionEmail({ ...decision, payment: { reference: 'MC-7K3P9Q', bank: null } });
        expect(html).toContain("We'll send you our bank details shortly");
        expect(html).toContain('MC-7K3P9Q');
        expect(html).not.toContain('Sort code');
    });

    it('has no payment block without payment details', () => {
        expect(createBookingDecisionEmail({ ...decision, status: 'DECLINED' })).not.toContain('How to pay');
    });
});

describe('check-in email', () => {
    const info = {
        address: '1 Example Road\nMaidenhead',
        checkInTime: '15:00',
        checkOutTime: '10:00',
        arrivalInstructions: 'Lockbox is by the back door',
        houseRules: 'No pets\nQuiet hours 23:00 to 07:00',
        wifiName: 'HouseWiFi',
        wifiPassword: 'hunter2',
    };

    it('includes the code and all details', () => {
        const html = createCheckInEmail({ ...decision, doorCode: '4827', reference: 'MC-7K3P9Q', info });
        for (const text of ['4827', '1 Example Road<br>Maidenhead', 'from\u00a015:00', 'by\u00a010:00', 'HouseWiFi', 'hunter2', 'Lockbox is by the back door', 'MC-7K3P9Q', 'House rules', 'Quiet hours 23:00 to 07:00']) {
            expect(html).toContain(text);
        }
    });

    it('groups the house rules and lists pets and charges', () => {
        const html = createCheckInEmail({
            ...decision, doorCode: '4827', reference: null,
            info: { ...info, houseRules: '## Noise\nQuiet after 11pm', petsAllowed: false, charges: [{ item: 'Early <check-in>', cost: '£20 an hour' }] },
        });
        for (const text of ['No pets', '<strong>Noise</strong>\nQuiet after 11pm', 'Early &lt;check-in&gt;: £20 an hour']) {
            expect(html).toContain(text);
        }
        expect(html).not.toContain('##');
    });

    it('works without guest info', () => {
        const html = createCheckInEmail({ ...decision, doorCode: '4827', info: null });
        expect(html).toContain('4827');
        expect(html).not.toContain('Wi-Fi');
        expect(html).not.toContain('House rules');
    });

    it('escapes host-entered text', () => {
        const html = createCheckInEmail({
            ...decision,
            guestName: xss,
            doorCode: xss,
            info: { ...info, address: xss, arrivalInstructions: xss, houseRules: xss, wifiPassword: xss },
        });
        expect(html).not.toContain(xss);
    });
});

describe('host lockbox reminder', () => {
    const base = { listingTitle: 'Stonefield Park', guestName: 'Jane', checkInDate: 'Tuesday 20 July 2027', requestsUrl: 'https://example.com/requests' };

    it('tells the host the code to set', () => {
        const html = createHostLockboxReminderEmail({ ...base, doorCode: '4827', paid: true });
        expect(html).toContain('4827');
        expect(html).not.toContain('No door code');
        expect(html).not.toContain("hasn't been marked");
    });

    it('warns when no code is set or payment is missing', () => {
        const html = createHostLockboxReminderEmail({ ...base, doorCode: null, paid: false });
        expect(html).toContain('No door code is set yet');
        expect(html).toContain("Payment hasn't been marked as received");
    });
});

describe('payment deadline in the acceptance email', () => {
    it('shows the deadline when set', () => {
        const html = createBookingDecisionEmail({
            ...decision,
            payment: { reference: 'MC-7K3P9Q', bank: null, dueBy: 'Thursday 4 March 2027' },
        });
        expect(html).toContain('please pay by Thursday 4 March 2027');
        expect(html).toContain('we may cancel');
    });

    it('says nothing about cancelling without a deadline', () => {
        const html = createBookingDecisionEmail({ ...decision, payment: { reference: 'MC-7K3P9Q', bank: null } });
        expect(html).not.toContain('we may cancel');
    });
});

describe('paying by card in the acceptance email', () => {
    const bank = { accountName: 'Test Host', sortCode: '00-00-00', accountNumber: '00000000' };
    const email = (payment: object) => createBookingDecisionEmail({
        guestName: 'Jane', listingTitle: 'Stonefield Park', checkInDate: '20 July', checkOutDate: '23 July', nights: 3, guestCount: 2,
        totalPrice: 450, status: 'ACCEPTED', payment: { reference: 'MC5DY0720K7', bank, ...payment },
    });

    it('has a button for each way to pay, and leaves bank details to the page', () => {
        const html = email({ payUrl: 'https://example.test/pay/abc' });
        expect(html).toContain('href="https://example.test/pay/abc"');
        expect(html).toContain('href="https://example.test/pay/abc?pay=bank"');
        expect(html).toContain('MC5DY0720K7');
        expect(html).not.toContain('00-00-00');
    });

    it('only offers card without bank details', () => {
        const html = email({ payUrl: 'https://example.test/pay/abc', bank: null });
        expect(html).toContain('Pay by card');
        expect(html).not.toMatch(/bank/i);
    });

    it('gives the bank details when card payments are off', () => {
        expect(email({ payUrl: null })).toContain('Pay by bank transfer and use the reference, so we can match your payment.');
        expect(email({ payUrl: null })).not.toMatch(/card/i);
    });

    it('asks for a photo of a sensible size', () => {
        expect(emailPhotoUrl('https://res.cloudinary.com/demo/image/upload/v1/home.jpg'))
            .toBe('https://res.cloudinary.com/demo/image/upload/c_fill,w_240,h_192,q_auto,f_jpg/v1/home.jpg');
        expect(emailPhotoUrl('/demo/stonefield/1.jpg')).toMatch(/^https?:\/\/.+\/demo\/stonefield\/1\.jpg$/);
    });
});
