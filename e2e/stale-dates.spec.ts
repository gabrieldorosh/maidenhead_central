import { expect, Page, test } from '@playwright/test';

import { listingCards } from './helpers';

// A listing page left open overnight, with the first chosen day now gone.
// Sends nothing, so it doesn't affect the other journeys.

const PASSED = 'Your check-in date has passed. Please choose new dates.';

const day = (page: Page, date: number) =>
    page
        .locator('button.rdrDay:not(.rdrDayPassive):not(.rdrDayDisabled)')
        .filter({ has: page.locator('span.rdrDayNumber', { hasText: new RegExp(`^${date}$`) }) })
        .first();

// Two months ahead: the host journey books days next month
async function chooseTenthToThirteenth(page: Page) {
    const now = new Date();
    const checkIn = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2, 10, 12));
    await page.goto('/');
    await listingCards(page).getByRole('link').click();
    await page.locator('button.rdrNextButton').click();
    await page.locator('button.rdrNextButton').click();
    await day(page, 10).click();
    await day(page, 13).click();
    await expect(page.getByRole('button', { name: 'Reserve' })).toBeEnabled();
    return checkIn;
}

// The page's clock jumps to midday on the day after check-in, then the guest comes back to the tab
async function comeBackTheNextDay(page: Page, checkIn: Date) {
    await page.clock.setFixedTime(new Date(checkIn.getTime() + 24 * 60 * 60 * 1000));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
}

test.describe('dates that go out of date in an open tab', () => {
    test('Reserve is off until new dates are chosen', async ({ page }) => {
        const checkIn = await chooseTenthToThirteenth(page);
        await comeBackTheNextDay(page, checkIn);

        await expect(page.getByText(PASSED)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Reserve' })).toBeDisabled();

        await day(page, 15).click();
        await expect(page.getByText(PASSED)).toHaveCount(0);
        await day(page, 18).click();
        await expect(page.getByRole('button', { name: 'Reserve' })).toBeEnabled();
    });

    test('an open form asks for new dates and keeps what was typed', async ({ page }) => {
        const checkIn = await chooseTenthToThirteenth(page);
        await page.getByRole('button', { name: 'Reserve' }).click();
        await page.locator('#name').fill('Olive Overnight');
        await page.locator('#email').fill('olive@example.test');
        await comeBackTheNextDay(page, checkIn);

        const dialog = page.getByRole('dialog', { name: 'Request to book' });
        await expect(dialog.getByText(PASSED)).toBeVisible();
        await expect(page.getByRole('button', { name: 'Send request' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Choose new dates' }).click();

        await day(page, 15).click();
        await day(page, 18).click();
        await page.getByRole('button', { name: 'Reserve' }).click();
        await expect(page.locator('#name')).toHaveValue('Olive Overnight');
        await expect(page.locator('#email')).toHaveValue('olive@example.test');
        await expect(page.getByRole('button', { name: 'Send request' })).toBeVisible();
    });
});
