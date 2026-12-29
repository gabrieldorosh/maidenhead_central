import { PrismaClient } from '@prisma/client';
import { expect, Page, test } from '@playwright/test';

import { E2E_DATABASE_URL } from './env';
import { listingCards } from './helpers';

// Stonefield Park has a 2-night minimum. Three months ahead, clear of the
// other journeys' bookings, which this removes again afterwards.

const NOTE = 'e2e short gaps';
const now = new Date();
const on = (day: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 3, day));

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });

const day = (page: Page, date: number) =>
    page
        .locator('button.rdrDay:not(.rdrDayPassive)')
        .filter({ has: page.locator('span.rdrDayNumber', { hasText: new RegExp(`^${date}$`) }) })
        .first();

test.describe('gaps shorter than the minimum stay', () => {
    test.beforeAll(async () => {
        const listing = await prisma.listing.findFirstOrThrow({ where: { title: 'Stonefield Park' } });
        const stay = (from: number, to: number) => ({
            listingId: listing.id,
            userId: listing.userId,
            startDate: on(from),
            endDate: on(to),
            totalPrice: 0,
            source: 'blocked',
            note: NOTE,
        });
        // One free night (the 9th), then two (the 13th and 14th)
        await prisma.reservation.createMany({ data: [stay(5, 9), stay(10, 13), stay(15, 18)] });
    });

    test.afterAll(async () => {
        await prisma.reservation.deleteMany({ where: { note: NOTE } });
        await prisma.$disconnect();
    });

    test('are greyed out, while gaps that fit can be booked to their last day', async ({ page }) => {
        await page.goto('/');
        await listingCards(page).getByRole('link').click();
        for (let i = 0; i < 3; i++) {
            await page.locator('button.rdrNextButton').click();
        }

        // Too short: the free night is faded, not struck through as booked
        await expect(day(page, 9)).toHaveClass(/rdrDayDisabled/);
        await expect(day(page, 9).locator('.mc-booked')).toHaveCount(0);
        await expect(day(page, 10)).toHaveClass(/rdrDayDisabled/);
        await expect(day(page, 10).locator('.mc-booked')).toHaveCount(1);

        // Check-out only day before the first booking
        await expect(day(page, 5)).not.toHaveClass(/rdrDayDisabled/);

        // Two nights fit exactly
        await day(page, 13).click();
        await day(page, 15).click();
        await page.getByLabel('Guests', { exact: true }).selectOption('2');
        await expect(page.getByRole('button', { name: 'Reserve' })).toBeEnabled();
        await expect(page.getByText(/^2 nights ×/)).toBeVisible();
    });
});
