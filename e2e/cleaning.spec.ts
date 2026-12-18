import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { CLEANER, E2E_DATABASE_URL, HOST } from './env';
import { emailTo, logIn } from './helpers';

// Cleaning schedule: a 9-night stay gives a refresh clean on day 7 and a clean
// on check-out. The host allocates a cleaner, leaves a note and emails it;
// the cleaner sees it as theirs. Self-contained: makes and removes its stay.
const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
let reservationId = '';

test.beforeAll(async () => {
    const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 3));
    const end = new Date(start.getTime() + 9 * 24 * 60 * 60 * 1000);
    const reservation = await prisma.reservation.create({
        data: { userId: listing.userId, listingId: listing.id, startDate: start, endDate: end, totalPrice: 900, source: 'manual', guestName: 'Long Stay' },
    });
    reservationId = reservation.id;
});

test.afterAll(async () => {
    await prisma.reservation.deleteMany({ where: { id: reservationId } });
    await prisma.cleanAssignment.deleteMany();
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
