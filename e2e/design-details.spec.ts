import { expect, Locator, Page, test } from '@playwright/test';

import { CLEANER, HOST } from './env';
import { logIn, openUserMenu } from './helpers';

// Small movements and messages that should be the same all over the site

// Every distinct value of a style while something happens
async function valuesDuring(page: Page, target: Locator, style: string, act: () => Promise<void>) {
    await target.evaluate((el, name) => {
        const seen = new Set<string>();
        Object.assign(window, { seenValues: seen });
        const look = () => {
            seen.add(getComputedStyle(el).getPropertyValue(name));
            requestAnimationFrame(look);
        };
        look();
    }, style);
    await act();
    await page.waitForTimeout(600);
    return page.evaluate(() => (window as unknown as { seenValues: Set<string> }).seenValues.size);
}

const mark = (row: Locator) => row.locator('span[aria-hidden="true"]').first();

test('a popup fades in the first time it is opened', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
        const seen = new Set<string>();
        Object.assign(window, { seenValues: seen });
        const look = () => {
            const box = document.querySelector('[role="dialog"] > div');
            if (box) seen.add(getComputedStyle(box).opacity);
            requestAnimationFrame(look);
        };
        look();
    });
    await page.getByRole('button', { name: /Check availability/ }).click();
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { seenValues: Set<string> }).seenValues.size)).toBeGreaterThan(2);
});

test('signing up with an email already in use says so under the box', async ({ page }) => {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Sign up' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Hannah');
    await dialog.getByLabel('Email').fill(HOST.email);
    await dialog.getByLabel('Password').fill('a-long-password-123');
    await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(dialog.getByRole('alert')).toContainText('already exists');
});

test.describe('host pages', () => {
    test.beforeEach(({ page }) => logIn(page, HOST));

    test('the marks slide in the sidebar and between the sections of a home', async ({ page }) => {
        await page.goto('/calendar');
        const side = page.getByRole('complementary').getByRole('navigation', { name: 'Your account' });
        const sideMark = side.locator('span.absolute');
        expect(await valuesDuring(page, sideMark, 'top', () => side.getByRole('link', { name: 'Analytics' }).click())).toBeGreaterThan(3);

        // It stays at the same height on a short page as on a long one
        const top = () => side.evaluate((el) => el.getBoundingClientRect().top);
        const onAnalytics = await top();
        await side.getByRole('link', { name: 'Calendar' }).click();
        await expect(page.getByRole('heading', { name: 'Calendar', level: 1 })).toBeVisible();
        expect(await top()).toBe(onAnalytics);

        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/listings');
        await page.getByRole('button', { name: 'Manage listing' }).first().click();
        const sections = page.getByRole('navigation', { name: 'Sections' });
        await expect(sections).toBeVisible();
        const row = sections.locator('div');
        expect(await valuesDuring(page, mark(row), 'left', () => page.locator('#host').scrollIntoViewIfNeeded())).toBeGreaterThan(3);
        // The row follows, so the section being read is always in view
        await expect.poll(() => row.evaluate((el) => {
            const tab = el.querySelector<HTMLElement>('[aria-current]')!;
            return tab.offsetLeft >= el.scrollLeft && tab.offsetLeft + tab.offsetWidth <= el.scrollLeft + el.clientWidth;
        })).toBe(true);
    });

    test('team: a problem shows under the box, and removing asks in the site\'s own popup', async ({ page }) => {
        await page.goto('/team');
        await page.getByLabel('Email address', { exact: true }).fill('nobody@example.test');
        await page.getByRole('button', { name: 'Save team member' }).click();
        await expect(page.locator('#team-email-error')).toContainText('No account with that email');

        const cleo = page.locator('[data-member]').filter({ hasText: CLEANER.name });
        await cleo.getByRole('button', { name: 'Remove' }).click();
        const popup = page.getByRole('dialog', { name: `Remove ${CLEANER.name}?` });
        await popup.getByRole('button', { name: 'Keep them' }).click();
        await expect(popup).toHaveCount(0);
        await expect(cleo).toBeVisible();
    });
});
