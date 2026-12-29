import { expect, test } from '@playwright/test';

import { CLEANER, HOST } from './env';
import { logIn } from './helpers';

// The host guide on the website (#93)

test('hosts can open the guide from their menu', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/bookings');
    await page.getByRole('navigation', { name: 'Your account' }).getByRole('link', { name: 'Help' }).click();
    await expect(page).toHaveTitle(/^Help/);
    await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible();

    await page.getByRole('link', { name: 'Set the door code' }).click();
    await expect(page.getByRole('heading', { name: 'Set the door code' })).toBeInViewport();

    // Every picture loads
    for (const picture of await page.locator('figure img').all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
});

test('nobody else can read the guide', async ({ page }) => {
    await page.goto('/help');
    await expect(page).toHaveURL(/\/login/);

    await logIn(page, CLEANER);
    await expect(page.getByRole('link', { name: 'Help', exact: true })).toHaveCount(0);
    await page.goto('/help');
    await expect(page.getByText('Only hosts can see this guide')).toBeVisible();
    expect(await page.content()).not.toContain('Set the door code');
});
