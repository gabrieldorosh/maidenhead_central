import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { appEnv, E2E_DATABASE_URL, HOST, MOCK_RESEND_PORT } from './env';
import { clearEmails, logIn, sentEmails } from './helpers';

// Emails that were queued or typed-in links that weren't saved, when something changes

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const DAY = 24 * 60 * 60 * 1000;
const GUEST = 'queued@example.test';
const mock = `http://localhost:${MOCK_RESEND_PORT}`;
const outage = (state: 'on' | 'off') => fetch(`${mock}/__outage/${state}`);
const inDays = (days: number) => new Date((Math.floor(Date.now() / DAY) + days) * DAY);
const soon = () => new Date(Date.now() + 60 * 60 * 1000);

async function booked(guestName: string, extra: object) {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    return prisma.bookingRequest.create({
        data: {
            listingId: listing.id, startDate: inDays(300), endDate: inDays(302), nights: 2, totalPrice: 300,
            guestName, guestEmail: GUEST, guestPhone: '07700 900000', guestCount: 2, status: 'ACCEPTED',
            paymentStatus: 'PAID', paidAt: inDays(-5), receiptSentAt: inDays(-5), ...extra,
        },
    });
}

test.beforeEach(clearEmails);
test.afterEach(async () => {
    await outage('off');
    await prisma.bookingRequest.deleteMany({ where: { guestEmail: GUEST } });
});
test.afterAll(() => prisma.$disconnect());

test('cancelling a stay stops an email queued for later that day', async ({ page }) => {
    await logIn(page, HOST);
    await clearEmails();
    // The mock's first email, waiting to go out
    await fetch(`${mock}/emails`, { method: 'POST', body: JSON.stringify({ to: GUEST, subject: 'Check-out tomorrow' }) });
    const booking = await booked('Quinn Queued', { stayEmailScheduledFor: soon(), stayEmailScheduledId: 'mock-1' });
    const cancelled = await page.request.patch(`/api/booking-requests/${booking.id}`, { data: { action: 'cancel', cancelledBy: 'host' } });
    expect(cancelled.ok()).toBe(true);
    expect((await sentEmails())[0]).toMatchObject({ subject: 'Check-out tomorrow', cancelled: true });
});

test('a host is told on screen when a queued door code could not be stopped', async ({ page }) => {
    await booked('Dora Doorcode', { checkInEmailScheduledFor: soon(), checkInEmailScheduledId: 'mock-1' });
    await logIn(page, HOST);
    await page.goto('/bookings');
    const row = page.getByTestId('booking-row').filter({ hasText: 'Dora Doorcode' });
    await row.getByRole('button').first().click();
    await outage('on');
    await row.getByRole('button', { name: 'Mark as not paid' }).click();
    await expect(page.getByText('could not be stopped. Change the lockbox code.')).toBeVisible();
});

test('the hosts are alerted when a cleaner could not be emailed', async ({ request }) => {
    const cleaner = await prisma.user.findFirstOrThrow({ where: { role: 'cleaner' } });
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const key = inDays(5).toISOString().slice(0, 10);
    // Told about a clean that has since gone, so there's a change to email
    const fingerprint = JSON.stringify({ v: 2, cleans: [{ listingId: listing.id, checkOut: key, nextCheckIn: null, sameDay: false, note: null }] });
    const before = await prisma.cleanerScheduleSnapshot.findUnique({ where: { userId: cleaner.id } });
    await prisma.cleanerScheduleSnapshot.upsert({ where: { userId: cleaner.id }, create: { userId: cleaner.id, fingerprint, sentAt: new Date() }, update: { fingerprint } });
    await prisma.jobRun.deleteMany({ where: { id: 'cleaners' } });

    const run = () => request.get('/api/cron/cleaners', { headers: { Authorization: `Bearer ${appEnv.CRON_SECRET}` } });
    await outage('on');
    expect((await run()).status()).toBe(500);
    expect((await prisma.jobRun.findUniqueOrThrow({ where: { id: 'cleaners' } })).lastError).toContain('1 of');
    // Tried again next time
    await outage('off');
    const again = await run();
    expect(again.ok()).toBe(true);
    expect(await again.json()).toMatchObject({ emailed: 1 });

    await prisma.cleanerScheduleSnapshot.deleteMany({ where: { userId: cleaner.id } });
    if (before) await prisma.cleanerScheduleSnapshot.create({ data: { userId: cleaner.id, fingerprint: before.fingerprint, sentAt: before.sentAt } });
});

test('Sync now saves a calendar link that was just typed', async ({ page }) => {
    const { id, icsUrl } = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const typed = 'https://www.airbnb.co.uk/calendar/ical/456.ics?s=typed';
    await logIn(page, HOST);
    await page.goto(`/listings/${id}/manage`);
    await page.getByLabel('Calendar link', { exact: true }).fill(typed);
    // The tests can't reach Airbnb, so the sync itself fails
    const synced = page.waitForResponse((response) => response.url().endsWith('/api/calendar/sync'));
    await page.getByRole('button', { name: 'Sync now' }).first().click();
    await synced;
    expect((await prisma.listing.findUniqueOrThrow({ where: { id } })).icsUrl).toBe(typed);
    await prisma.listing.update({ where: { id }, data: { icsUrl } });
});
