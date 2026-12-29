import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { CLEANER, E2E_DATABASE_URL, HOST } from './env';
import { emailTo, logIn } from './helpers';

// Cleaning schedule: a 9-night stay gives a refresh clean on day 7 and a clean
// on check-out. The host allocates a cleaner, leaves a note and emails it;
// the cleaner sees it as theirs. Self-contained: makes and removes its stay.
const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
let reservationId = '';
let pastReservationId = '';
const DAY = 24 * 60 * 60 * 1000;

test.beforeAll(async () => {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 3));
    const end = new Date(start.getTime() + 9 * 24 * 60 * 60 * 1000);
    const reservation = await prisma.reservation.create({
        data: { userId: listing.userId, listingId: listing.id, startDate: start, endDate: end, totalPrice: 900, source: 'manual', guestName: 'Long Stay' },
    });
    reservationId = reservation.id;
    // Left five days ago
    const past = await prisma.reservation.create({
        data: { userId: listing.userId, listingId: listing.id, startDate: new Date(start.getTime() - 11 * DAY), endDate: new Date(start.getTime() - 8 * DAY), totalPrice: 300, source: 'manual', guestName: 'Past Stay' },
    });
    pastReservationId = past.id;
});

test.afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { id: { in: [reservationId, pastReservationId] } } });
    await prisma.cleanAssignment.deleteMany();
    await prisma.user.updateMany({ where: { email: CLEANER.email }, data: { cleanerPay: null } });
    await prisma.$disconnect();
});

test('host allocates cleans and emails them; the cleaner sees theirs', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/cleaning');
    const rows = page.getByTestId('clean-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Refresh clean');

    const refresh = rows.first();
    await refresh.getByRole('combobox').first().selectOption({ label: CLEANER.name });
    await expect(page.getByText('Cleaner allocated')).toBeVisible();
    await refresh.getByLabel('Notes for the cleaner').fill('Fresh towels for 4');
    await refresh.getByLabel('Notes for the cleaner').blur();
    await expect(page.getByText('Note saved')).toBeVisible();

    await refresh.getByRole('button', { name: 'Email this clean' }).click();
    await expect(page.getByText('Clean emailed')).toBeVisible();
    const single = await emailTo(CLEANER.email, 'Your next clean');
    expect(single.html).toContain('Fresh towels for 4');
    expect(single.html).toContain('refresh clean');

    // The whole fortnight: only the allocated clean is theirs
    const sendForm = page.getByRole('form', { name: 'Send a cleaner their schedule' });
    await sendForm.getByRole('combobox').nth(1).selectOption({ label: 'Next 2 weeks' });
    await sendForm.getByRole('button', { name: 'Email their cleans' }).click();
    await expect(page.getByText('Schedule emailed (1 clean)')).toBeVisible();
    await emailTo(CLEANER.email, 'Your cleans for the next 14 days');

    // Saved, and shown to the cleaner
    await page.context().clearCookies();
    await logIn(page, CLEANER);
    await page.goto('/cleaning');
    await expect(page.getByTestId('clean-row').first()).toContainText('Yours');
    await expect(page.getByText('Note: Fresh towels for 4')).toBeVisible();
    await expect(page.getByTestId('clean-row').nth(1)).toContainText('Not allocated yet');
});

test('pay follows the cleaner\'s usual rate, can be changed for one clean, and only hosts see it', async ({ page }) => {
    const setRate = async (rate: string) => {
        await page.goto('/team');
        await page.locator('[data-member]', { hasText: CLEANER.email }).getByRole('button', { name: 'Edit' }).click();
        await page.getByLabel('Usual pay for a clean').fill(rate);
        await page.getByRole('button', { name: 'Save team member' }).click();
    };
    await logIn(page, HOST);
    await setRate('lots');
    await expect(page.getByText('Enter the pay in pounds, up to £10,000')).toBeVisible();
    await setRate('61.50');
    await expect(page.locator('[data-member]', { hasText: CLEANER.email })).toContainText('£61.50 a clean');

    // Both upcoming cleans at the usual rate, then one of them changed
    await page.goto('/cleaning');
    const rows = page.getByTestId('clean-row');
    const total = page.getByTestId('cleaner-pay-total');
    await expect(rows.nth(1).getByLabel('Pay (£)')).toBeDisabled();
    for (const i of [0, 1]) {
        await rows.nth(i).getByRole('combobox').selectOption({ label: CLEANER.name });
        await expect(rows.nth(i).getByLabel('Pay (£)')).toHaveValue('61.50');
    }
    await expect(total).toContainText('£123');
    await rows.nth(1).getByLabel('Pay (£)').fill('83');
    await rows.nth(1).getByLabel('Pay (£)').press('Enter');
    await expect(page.getByText('Pay saved')).toBeVisible();
    await expect(total).toContainText('£144.50');
    // The notes box doesn't undo the pay
    await rows.nth(1).getByLabel('Notes for the cleaner').fill('Ovens too');
    await rows.nth(1).getByLabel('Notes for the cleaner').blur();
    await expect(page.getByText('Note saved')).toBeVisible();

    // A clean that is already done
    await page.getByRole('tab', { name: 'Past' }).click();
    const past = rows.first();
    await past.getByRole('combobox').selectOption({ label: CLEANER.name });
    await expect(past.getByLabel('Pay (£)')).toHaveValue('61.50');

    // A new rate changes cleans to come, not done ones or ones with their own amount
    await setRate('72');
    await expect(page.locator('[data-member]', { hasText: CLEANER.email })).toContainText('£72 a clean');
    await page.goto('/cleaning');
    await expect(rows.nth(0).getByLabel('Pay (£)')).toHaveValue('72');
    await expect(rows.nth(1).getByLabel('Pay (£)')).toHaveValue('83');
    await page.getByRole('tab', { name: 'Past' }).click();
    await expect(rows.first().getByLabel('Pay (£)')).toHaveValue('61.50');

    // Empty goes back to the usual rate
    await page.getByRole('tab', { name: 'Upcoming' }).click();
    await rows.nth(1).getByLabel('Pay (£)').fill('');
    await rows.nth(1).getByLabel('Pay (£)').press('Enter');
    await expect(rows.nth(1).getByLabel('Pay (£)')).toHaveValue('72');

    // Earnings adds up both years the cleans may fall in
    let earned = 0;
    const year = new Date().getUTCFullYear();
    for (const y of [year - 1, year, year + 1]) {
        await page.goto(`/earnings?year=${y}`);
        await expect(page.getByRole('columnheader', { name: 'Cleaner pay' })).toBeVisible();
        const cell = await page.locator('tfoot td').nth(7).innerText();
        earned += Number(cell.replace(/[£,]/g, ''));
    }
    expect(earned).toBe(72 + 72 + 61.5);

    // The cleaner's own page holds no pay, not even in its source
    await page.context().clearCookies();
    await logIn(page, CLEANER);
    const response = await page.goto('/cleaning');
    await expect(rows.first()).toContainText('Yours');
    await expect(page.getByText('Pay (£)')).toHaveCount(0);
    const html = await response!.text();
    expect(html).not.toMatch(/cleanerPay|61\.5|"pay\\?":\s*\d/);
});

test('admins choose who gets booking request emails', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/team');
    const list = page.getByRole('list', { name: 'Booking request emails' });
    // Starts as ADMIN_EMAILS
    await expect(list).toContainText(HOST.email);
    await page.getByLabel('Email address to add').fill('Owner@Example.test');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Address added')).toBeVisible();
    await expect(list).toContainText('owner@example.test');
    // guest-booking.spec checks the owner gets the next booking request
});
