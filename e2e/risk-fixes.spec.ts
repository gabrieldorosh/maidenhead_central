import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { encryptDoorCode } from '../app/libs/doorCode';
import { appEnv, E2E_DATABASE_URL, HOST, MOCK_RESEND_PORT, STAFF_OUTSIDER } from './env';
import { emailTo, logIn, sentEmails } from './helpers';

// Against a real MongoDB, whose filters treat a missing field and null
// differently. Runs last; each test makes and removes its own bookings.

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const DAY = 24 * 60 * 60 * 1000;
const ukToday = () => new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())}T00:00:00.000Z`);
const created: string[] = [];

async function paidBooking(guest: string, startsInDays: number, extra: object = {}) {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const startDate = new Date(ukToday().getTime() + startsInDays * DAY);
    const booking = await prisma.bookingRequest.create({
        data: {
            listingId: listing.id, guestName: guest, guestEmail: `${guest.split(' ')[0].toLowerCase()}@example.test`, guestPhone: '07700 900000',
            guestCount: 2, startDate, endDate: new Date(startDate.getTime() + 2 * DAY), nights: 2, totalPrice: 300, status: 'ACCEPTED',
            paymentReference: 'MCRISK1', paymentStatus: 'PAID', paidAt: new Date(), ...extra,
        },
    });
    created.push(booking.id);
    return booking;
}

const cron = (request: import('@playwright/test').APIRequestContext) =>
    request.get('/api/cron/check-in', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });

test.afterEach(async () => {
    await prisma.bookingRequest.deleteMany({ where: { id: { in: created.splice(0) } } });
    await prisma.listingGuestInfo.updateMany({ data: { checkInTime: '15:00' } });
});
test.afterAll(() => prisma.$disconnect());

test('the door code is queued for the right minute, and stopped when the booking is cancelled', async ({ page, request }) => {
    const minutesLeft = (ukToday().getTime() + DAY - Date.now()) / 60_000;
    test.skip(minutesLeft < 45, 'Too close to midnight to queue anything for today');
    await prisma.listingGuestInfo.updateMany({ data: { checkInTime: '23:59' } });
    // The last guest's code is used, because this booking has none
    await paidBooking('Priya Previous', -5, { doorCodeEncrypted: encryptDoorCode('8642', appEnv.DOOR_CODE_SECRET) });
    const booking = await paidBooking('Quentin Queued', 0);

    expect(await (await cron(request)).json()).toMatchObject({ checkInEmails: 0, checkInEmailsQueued: 1 });
    const email = await emailTo('quentin@example.test', 'check-in details') as { html: string; scheduled_at?: string };
    expect(email.html).toContain('8642');
    const sendAt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).format(new Date(email.scheduled_at!));
    expect(sendAt).toBe('23:29');

    await logIn(page, HOST);
    await page.goto('/bookings');
    const row = page.getByTestId('booking-row').filter({ hasText: 'Quentin Queued' });
    await row.getByRole('button').first().click();
    await expect(row.getByText(/^Scheduled for .*23:29$/)).toBeVisible();

    // Cancelling: the host has to say who is cancelling, and sees the refund
    await row.getByRole('button', { name: 'Cancel booking' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Cancel booking' }).click();
    await expect(page.getByText('Choose who is cancelling')).toBeVisible();
    await dialog.getByLabel('The guest asked to cancel').check();
    await expect(dialog.getByTestId('refund-note')).toContainText('£0');
    await dialog.getByLabel('We are cancelling').check();
    await expect(dialog.getByTestId('refund-note')).toContainText('£300');
    await dialog.getByRole('button', { name: 'Cancel booking' }).click();
    await expect(page.getByText('Pay back £300')).toBeVisible();

    const cancelled = await emailTo('quentin@example.test', 'cancelled');
    expect(cancelled.html).toContain('full refund of £300');
    const all = await (await request.get(`http://localhost:${MOCK_RESEND_PORT}/__emails`)).json() as { to: string[]; subject: string; cancelled?: boolean }[];
    expect(all.find((e) => e.to.includes('quentin@example.test') && /check-in details/i.test(e.subject))?.cancelled).toBe(true);
    expect(await prisma.bookingRequest.findUniqueOrThrow({ where: { id: booking.id } }))
        .toMatchObject({ status: 'CANCELLED', cancelledBy: 'host', refundAmount: 300, checkInEmailScheduledFor: null });
});

test('the refund goes by the day the guest asked, not the day the host cancels', async ({ page }) => {
    // Asked 43 days before check-in (full refund); cancelled by the host 41 days before (half)
    const booking = await paidBooking('Rhea Refund', 41, { createdAt: new Date(Date.now() - 10 * DAY) });
    await logIn(page, HOST);
    const asked = new Date(ukToday().getTime() - 2 * DAY).toISOString().slice(0, 10);
    const cancel = (data: object) => page.request.patch(`/api/booking-requests/${booking.id}`, { data: { action: 'cancel', ...data } });

    expect((await cancel({})).status()).toBe(400);
    expect((await cancel({ cancelledBy: 'guest', requestedOn: '2020-01-01' })).status()).toBe(400);
    expect(await (await cancel({ cancelledBy: 'guest', requestedOn: asked })).json()).toMatchObject({ status: 'CANCELLED', refundAmount: 300 });
    expect((await emailTo('rhea@example.test', 'cancelled')).html).toContain('as you asked');
});

test('the other hosts are told who decided on a booking, and the one who did is not', async ({ page }) => {
    const booking = await paidBooking('Dora Decided', 60, { status: 'PENDING', paymentStatus: null, paidAt: null, paymentReference: null });
    await logIn(page, HOST);
    const before = (await (await page.request.get('/api/settings/notifications')).json()).emails as string[];
    await page.request.put('/api/settings/notifications', { data: { emails: [HOST.email, 'other-host@example.test'] } });
    try {
        expect((await page.request.patch(`/api/booking-requests/${booking.id}`, { data: { action: 'decline' } })).status()).toBe(200);
        const email = await emailTo('other-host@example.test', `${HOST.name} declined Dora Decided's request`);
        expect(email.to).toEqual(['other-host@example.test']);
        // A second decision is refused, and nobody is emailed about it
        expect((await page.request.patch(`/api/booking-requests/${booking.id}`, { data: { action: 'accept', skipCalendarCheck: true } })).status()).toBe(409);
        expect((await sentEmails()).filter((e) => e.subject.includes('Dora Decided'))).toHaveLength(1);
    } finally {
        await page.request.put('/api/settings/notifications', { data: { emails: before } });
    }
});

test('a late payment is reported to the hosts once, and the booking stays', async ({ request }) => {
    const booking = await paidBooking('Lara Late', 20, { paymentStatus: 'AWAITING', paidAt: null, paymentDueAt: new Date(Date.now() - 2 * DAY) });
    expect(await (await cron(request)).json()).toMatchObject({ overdueNotices: 1 });
    await emailTo(HOST.email, 'Payment overdue: Lara Late');
    expect(await (await cron(request)).json()).toMatchObject({ overdueNotices: 0 });
    expect((await prisma.bookingRequest.findUniqueOrThrow({ where: { id: booking.id } })).status).toBe('ACCEPTED');
});

test('password guessing is stopped, and changing a password logs out other devices', async ({ page, request }) => {
    const { csrfToken } = await (await request.get('/api/auth/csrf')).json();
    const guess = async (password: string) => (await request.post('/api/auth/callback/credentials', {
        form: { csrfToken, email: STAFF_OUTSIDER.email, password, json: 'true' },
    })).text();
    for (let i = 0; i < 5; i++) expect(decodeURIComponent(await guess(`wrong-${i}`))).toContain('Invalid credentials');
    expect(decodeURIComponent(await guess(STAFF_OUTSIDER.password))).toContain('Too many attempts');
    await prisma.loginAttempt.deleteMany();

    await logIn(page, HOST);
    await page.goto('/bookings');
    await expect(page.getByRole('heading', { name: 'Bookings' })).toBeVisible();
    await prisma.user.update({ where: { email: HOST.email }, data: { passwordChangedAt: new Date() } });
    await page.goto('/bookings');
    await expect(page.getByText('Log in to see this page')).toBeVisible();
    await prisma.user.update({ where: { email: HOST.email }, data: { passwordChangedAt: null } });
});
