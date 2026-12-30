import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { encryptDoorCode } from '../app/libs/doorCode';
import { appEnv, E2E_DATABASE_URL, HOST, MOCK_SMS_PORT } from './env';
import { emailTo, logIn, sentEmails } from './helpers';
import type { MockText } from './mockSmsWorks';

// The check-in cron (#58, #59) on check-in day, against a real MongoDB. A
// booking request saved by Prisma has no checkInEmailSentAt or
// hostReminderSentAt field at all, so this catches filters that only match
// null. Self-contained: creates its own booking and removes it afterwards.

const GUEST = 'checkin-guest@example.test';
const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const texts = async (): Promise<MockText[]> => (await fetch(`http://localhost:${MOCK_SMS_PORT}/__texts`)).json();
const setTexts = (body: object) => fetch(`http://localhost:${MOCK_SMS_PORT}/__set`, { method: 'POST', body: JSON.stringify(body) });
let requestId = '';

test.afterAll(async () => {
    if (requestId) await prisma.bookingRequest.deleteMany({ where: { id: requestId } });
    await prisma.listingGuestInfo.updateMany({ data: { checkInTime: '15:00' } });
    await prisma.siteSettings.updateMany({ data: { arrivalPhone: null } });
    await setTexts({ down: false });
    await prisma.$disconnect();
});

test('the check-in job sends the door code on check-in day, once', async ({ request }) => {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    // The email goes 30 minutes before check-in; a midnight check-in makes it due whenever this runs
    await prisma.listingGuestInfo.update({ where: { listingId: listing.id }, data: { checkInTime: '00:00' } });

    // Today's UK date at UTC midnight, as stay dates are stored
    const ukToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
    const start = new Date(`${ukToday}T00:00:00.000Z`);
    const end = new Date(start.getTime() + 2 * 24 * 60 * 60 * 1000);

    const created = await prisma.bookingRequest.create({
        data: {
            listingId: listing.id,
            guestName: 'Check-in Guest',
            guestEmail: GUEST,
            guestPhone: '07700 900000',
            guestCount: 2,
            startDate: start,
            endDate: end,
            nights: 2,
            totalPrice: 300,
            status: 'ACCEPTED',
            paymentReference: 'MC-CHECK1',
            paymentStatus: 'PAID',
            paidAt: new Date(),
            doorCodeEncrypted: encryptDoorCode('5937', appEnv.DOOR_CODE_SECRET),
            doorCodeSetAt: new Date(),
        },
    });
    requestId = created.id;

    const cron = () => request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });

    const first = await cron();
    expect(first.status()).toBe(200);
    expect(await first.json()).toMatchObject({ checkInEmails: 1, reminders: 1 });

    const checkIn = await emailTo(GUEST, 'check-in details');
    expect(checkIn.html).toContain('5937');
    expect(checkIn.html).toContain('1 Test Street, Maidenhead');
    expect(checkIn.html).toContain('Quiet hours 23:00 to 07:00');
    await emailTo(HOST.email, 'Set the lockbox: Check-in Guest');

    const saved = await prisma.bookingRequest.findUniqueOrThrow({ where: { id: requestId } });
    expect(saved.checkInEmailSentAt).not.toBeNull();
    expect(saved.hostReminderSentAt).not.toBeNull();

    // A second run (or a retry by Vercel) sends nothing more
    expect(await (await cron()).json()).toMatchObject({ checkInEmails: 0, reminders: 0 });
});

test('the door code is texted as well, and the hosts hear if it did not arrive', async ({ page, request }) => {
    const cron = async () => {
        const response = await request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });
        expect(response.status()).toBe(200);
        return response.json();
    };
    const booking = () => prisma.bookingRequest.findUniqueOrThrow({ where: { id: requestId } });
    const problemEmails = async () => (await sentEmails()).filter((e) => e.subject.includes('text may not have arrived')).length;

    // Sent by the last test's job, once, and not known to have arrived
    expect((await texts()).filter((t) => t.content.includes('5937'))).toEqual([expect.objectContaining({
        sender: 'MhdCentral', destination: '447700900000', status: 'SENT',
        content: "Maidenhead Central: your door code for Stonefield Park is 5937. Check-in is from 12am today. Any problems, reply to our check-in email. You can't reply to this text.",
    })]);
    await setTexts({ status: 'DELIVERED' });
    expect(await cron()).toMatchObject({ texts: { arrived: 1, problems: 0 } });
    expect((await booking()).checkInTextStatus).toBe('DELIVERED');

    // The number to ring is set on the Team page, by hosts only
    expect((await page.request.put('/api/settings/arrival-phone', { data: { number: '07700 900999' } })).ok()).toBe(false);
    await logIn(page, HOST);
    await page.goto('/team');
    const form = page.getByRole('form', { name: 'Number to call on arrival' });
    await form.getByLabel('Phone number').fill('07700 90012');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Check the number.')).toBeVisible();
    await form.getByLabel('Phone number').fill('07700 900123');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Arrival number saved')).toBeVisible();

    // Resend sends the text again, now with the number, and so does the email
    expect((await page.request.post(`/api/booking-requests/${requestId}/check-in-email`)).ok()).toBe(true);
    expect((await texts()).at(-1)!.content).toContain('Any problems, call 07700 900123.');
    expect((await sentEmails()).filter((e) => e.to.includes(GUEST)).at(-1)!.html).toContain('tel:07700900123');

    // It fails on the way: the hosts are told, once
    await setTexts({ status: 'UNDELIVERABLE' });
    expect(await cron()).toMatchObject({ texts: { arrived: 0, problems: 1 } });
    expect((await emailTo(HOST.email, 'Door code text may not have arrived: Check-in Guest')).html).toContain('07700 900000');
    await cron();
    expect(await problemEmails()).toBe(1);

    // The text service is down: the email still goes
    await setTexts({ down: true });
    expect((await page.request.post(`/api/booking-requests/${requestId}/check-in-email`)).ok()).toBe(true);
    expect((await booking()).checkInTextStatus).toBe('FAILED');
    expect(await problemEmails()).toBe(2);
    await setTexts({ down: false });

    // Not a UK mobile: email only
    const before = (await texts()).length;
    await prisma.bookingRequest.update({ where: { id: requestId }, data: { guestPhone: '+1 212 555 0100' } });
    expect((await page.request.post(`/api/booking-requests/${requestId}/check-in-email`)).ok()).toBe(true);
    expect(await texts()).toHaveLength(before);

    // The number never shows on the website, but the terms mention it
    for (const path of ['/contact', '/check-in', '/faq', '/privacy']) expect(await (await request.get(path)).text()).not.toContain('900123');
    expect(await (await request.get('/terms')).text()).toContain('on the phone number in your booking emails');
    expect(await (await request.get('/privacy')).text()).toContain('The SMS Works');
});
