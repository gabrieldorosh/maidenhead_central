import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { E2E_DATABASE_URL, HOST } from './env';
import { logIn } from './helpers';

// The reply time guests are shown, worked out from the last 20 real requests

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const HOUR = 60 * 60 * 1000;
const PHONE = '07700 900321'; // marks this file's requests, to remove them

async function declinedAfter(hours: number, order: number, guestName: string, guestEmail = 'waiting@example.test') {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    // Dated just ahead, so they are the latest whatever the other tests left behind
    const createdAt = new Date(Date.now() + HOUR + order * 1000);
    const startDate = new Date('2031-05-01T00:00:00Z');
    await prisma.bookingRequest.create({
        data: {
            listingId: listing.id, guestName, guestEmail, guestPhone: PHONE, guestCount: 2,
            startDate, endDate: new Date(startDate.getTime() + 48 * HOUR), nights: 2, totalPrice: 300,
            status: 'DECLINED', createdAt, answeredAt: new Date(createdAt.getTime() + hours * HOUR),
        },
    });
}

test.afterAll(async () => {
    await prisma.bookingRequest.deleteMany({ where: { guestPhone: PHONE } });
    await prisma.$disconnect();
});

test('guests see how long we usually take, without practice bookings', async ({ page }) => {
    for (let i = 0; i < 16; i++) await declinedAfter(2, i, 'Quick Answer');
    for (let i = 16; i < 20; i++) await declinedAfter(20, i, 'Slow Answer');
    await declinedAfter(20, 20, 'Tessa Tryout');
    // From a host's own address, so never counted
    for (let i = 21; i < 26; i++) await declinedAfter(90, i, 'Hannah Host', HOST.email);

    const DAY = 'We usually answer booking requests within a day.';
    const THREE_HOURS = 'We usually answer booking requests within 3 hours.';
    await page.goto('/contact');
    await expect(page.getByText(DAY)).toBeVisible();

    await logIn(page, HOST);
    await page.goto('/bookings');
    await page.getByRole('tab', { name: /cancelled/i }).click();
    const row = page.getByTestId('booking-row').filter({ hasText: 'Tessa Tryout' });
    await row.getByRole('button').first().click();
    const tick = row.getByRole('checkbox', { name: /Practice booking/ });
    await expect(tick).not.toBeChecked();
    const saved = page.waitForResponse((response) => response.url().endsWith('/practice') && response.ok());
    await tick.check();
    await saved;

    await page.goto('/contact');
    await expect(page.getByText(THREE_HOURS)).toBeVisible();
    await page.goto('/listings/stonefield-park');
    await page.locator('button.rdrNextButton').click();
    const days = page.locator('button.rdrDay:not(.rdrDayPassive):not(.rdrDayDisabled)');
    await days.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^5$/ }) }).first().click();
    await days.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^8$/ }) }).first().click();
    await page.getByLabel('Guests', { exact: true }).selectOption('2');
    await page.getByRole('button', { name: 'Reserve' }).click();
    await expect(page.getByRole('dialog').getByText(THREE_HOURS)).toBeVisible();
});
