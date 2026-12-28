import { expect, Page, test } from '@playwright/test';

import { HOST } from './env';
import { logIn } from './helpers';

// The tabs along the top of the host pages on a phone: the blue mark slides
// from one to the next, and the row glides along to keep the tab in view.

test.use({ viewport: { width: 390, height: 844 } });

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Your account' });

// Every distinct place the mark and the row are seen in while a tab opens
async function recordMove(page: Page, name: string) {
    await page.evaluate(() => {
        const mark = document.querySelector<HTMLElement>('nav[aria-label="Your account"] span[aria-hidden="true"]')!;
        const row = mark.parentElement!;
        const seen = { mark: new Set<number>(), row: new Set<number>() };
        Object.assign(window, { seen });
        const look = () => {
            seen.mark.add(parseFloat(getComputedStyle(mark).left));
            seen.row.add(row.scrollLeft);
            requestAnimationFrame(look);
        };
        look();
    });
    await tabs(page).getByRole('link', { name }).click();
    await expect(tabs(page).getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
    await expect.poll(() => markIsBehind(page, name)).toBe(true);
    return page.evaluate(() => {
        const { seen } = window as unknown as { seen: { mark: Set<number>; row: Set<number> } };
        return { mark: seen.mark.size, row: seen.row.size };
    });
}

async function markIsBehind(page: Page, name: string) {
    const tab = await tabs(page).getByRole('link', { name }).boundingBox();
    const mark = await tabs(page).locator('span[aria-hidden="true"]').first().boundingBox();
    return !!tab && !!mark && (['x', 'y', 'width', 'height'] as const).every((side) => Math.abs(tab[side] - mark[side]) < 1);
}

test('the mark slides between tabs and the row follows', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/calendar');
    await expect.poll(() => markIsBehind(page, 'Calendar')).toBe(true);

    const moved = await recordMove(page, 'Homes');
    expect(moved.mark).toBeGreaterThan(3);
    expect(moved.row).toBeGreaterThan(3);
});

test('the mark goes straight there for people who prefer less motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await logIn(page, HOST);
    await page.goto('/calendar');
    await expect.poll(() => markIsBehind(page, 'Calendar')).toBe(true);

    const moved = await recordMove(page, 'Homes');
    expect(moved.mark).toBeLessThanOrEqual(2);
    expect(moved.row).toBeLessThanOrEqual(2);
});

test('the mark sets off on the tap, without waiting for the page', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/calendar');
    await expect.poll(() => markIsBehind(page, 'Calendar')).toBe(true);

    // A slow connection: the next page takes over a second to arrive
    await page.route(/\/listings(\?|$)/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await route.continue();
    });
    await tabs(page).getByRole('link', { name: 'Homes' }).click();
    await expect.poll(() => markIsBehind(page, 'Homes'), { timeout: 1000 }).toBe(true);
    expect(new URL(page.url()).pathname).toBe('/calendar');

    // Changing your mind moves it again, and going back puts it back
    await tabs(page).getByRole('link', { name: 'Earnings' }).click();
    await expect.poll(() => markIsBehind(page, 'Earnings'), { timeout: 1000 }).toBe(true);
    await page.waitForURL('**/earnings');
    await page.goBack();
    await expect.poll(() => markIsBehind(page, 'Calendar')).toBe(true);
});
