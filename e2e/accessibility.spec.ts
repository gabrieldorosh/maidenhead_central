import { expect, Page, test } from '@playwright/test';

import { HOST } from './env';
import { logIn } from './helpers';

// Using the site with a keyboard

const month = (page: Page) => page.locator('.rdrMonthPicker select');

test('the first Tab offers a way past the menu', async ({ page }) => {
    await page.goto('/faq');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('#content')).toBeFocused();
});

test('Tab stays inside an open popup, and closing it goes back to its button', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: /Check availability/ });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Search' });
    await expect(dialog).toBeVisible();
    for (const key of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 45; i++) {
            await page.keyboard.press(key);
            expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
        }
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
});

test('the calendar stays on the month being looked at', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('article').filter({ hasText: 'Stonefield Park' }).getByRole('link').click();
    // Straight away: the page updates itself about a second after it opens
    await page.locator('button.rdrNextButton').click();
    const chosen = await month(page).inputValue();
    await page.waitForTimeout(2500);
    expect(await month(page).inputValue()).toBe(chosen);
});

test('arrow keys move between the booking tabs', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/bookings');
    await page.getByRole('tab', { selected: true }).focus();
    await page.keyboard.press('ArrowRight');
    const past = page.getByRole('tab', { name: /Past/ });
    await expect(past).toBeFocused();
    await expect(past).toHaveAttribute('aria-selected', 'true');
});
