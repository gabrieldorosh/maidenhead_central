import { expect, test } from '@playwright/test';

import { HOST, STAFF_OUTSIDER } from './env';
import { emailTo, listingCards, logIn, openUserMenu } from './helpers';

// Host journey (#66): review the request from guest-booking.spec.ts, accept,
// mark paid, set a door code; then manage the listing. Runs after the guest
// spec (files run in name order with one worker).

const GUEST_EMAIL = 'guest@example.test';

test.describe('host management journey', () => {
    test('host accepts the request, marks it paid and sets a door code', async ({ page }) => {
        await logIn(page, HOST);
        await page.goto('/requests');
        await expect(page.getByText('Gary Guest')).toBeVisible();

        await page.getByRole('button', { name: 'Accept', exact: true }).click();
        await page.getByRole('button', { name: 'Accept and block dates' }).click();
        await expect(page.getByText('Request accepted')).toBeVisible();

        // Guest gets bank details and a reference
        const accepted = await emailTo(GUEST_EMAIL, 'accepted');
        expect(accepted.html).toContain('How to pay');
        expect(accepted.html).toMatch(/MC-[2-9A-HJKMNP-Z]{6}/);
        expect(accepted.html).toContain('00-00-00');

        await page.getByRole('tab', { name: /Accepted/ }).click();
        await expect(page.getByText('Awaiting bank transfer')).toBeVisible();

        await page.getByRole('button', { name: 'Mark as paid' }).click();
        await expect(page.getByText('Marked as paid')).toBeVisible();
        await expect(page.getByText(/^Paid/)).toBeVisible();

        // Guest gets a receipt (#60), and the panel says so
        const receipt = await emailTo(GUEST_EMAIL, 'Payment received');
        expect(receipt.html).toContain('Keep this email as your receipt');
        await expect(page.getByText(/^Receipt sent/)).toBeVisible();

        await page.getByRole('button', { name: 'Generate' }).click();
        await expect(page.getByText(/Door code set to \d{4}/)).toBeVisible();

        // Not check-in day yet, so no check-in email
        await expect(page.getByText(/Sends automatically on the morning of check-in/)).toBeVisible();
    });

    test('accepted dates are blocked for the next guest', async ({ page }) => {
        await page.goto('/');
        await listingCards(page).getByRole('link').click();
        await page.locator('button.rdrNextButton').click();
        const day11 = page
            .locator('button.rdrDay:not(.rdrDayPassive)')
            .filter({ has: page.locator('span.rdrDayNumber', { hasText: /^11$/ }) })
            .first();
        await expect(day11).toHaveClass(/rdrDayDisabled/);
    });

    test('host manages the listing: price and visibility', async ({ page }) => {
        await logIn(page, HOST);
        await openUserMenu(page);
        await page.getByRole('button', { name: 'Manage listings' }).click();
        await expect(page).toHaveURL(/\/listings$/);
        await expect(page.getByText('Hidden: not shown on the website')).toBeVisible();

        // Open Stonefield's manage page (the published £150 one)
        await page
            .getByRole('article')
            .filter({ hasText: 'Stonefield Park' })
            .getByRole('button', { name: 'Manage Listing' })
            .click();
        await expect(page.getByText('Manage "Stonefield Park"')).toBeVisible();

        // Change the price
        const price = page.getByRole('spinbutton', { name: 'Price per night' });
        await price.fill('175');
        await page.getByRole('textbox', { name: /^Badge/ }).fill('Most popular');
        await page.getByRole('button', { name: 'Save Changes' }).click();
        await expect(page.getByText('Listing updated successfully')).toBeVisible();

        // Hide it, check it leaves the homepage, then publish again
        await page.getByLabel(/^Hidden/).click();
        await expect(page.getByText('Listing is now hidden')).toBeVisible();
        await page.goto('/');
        await expect(listingCards(page)).toHaveCount(0);

        await page.goBack();
        await page.getByLabel(/^Published/).click();
        await expect(page.getByText('Listing is now published')).toBeVisible();
        await page.goto('/');
        await expect(listingCards(page)).toHaveCount(1);
        await expect(page.getByText(/£\s*175/)).toBeVisible();
        await expect(page.getByText('Most popular').first()).toBeVisible();
    });

    test('non-admins cannot manage listings', async ({ page, request }) => {
        await logIn(page, STAFF_OUTSIDER);
        await openUserMenu(page);
        await expect(page.getByRole('button', { name: 'Manage listings' })).toHaveCount(0);
        await page.keyboard.press('Escape');

        await page.goto('/listings');
        await expect(page.getByText('Only admins can manage listings.')).toBeVisible();

        // The API refuses too, even when signed in
        const res = await page.request.post('/api/listings', { data: { title: 'Sneaky' } });
        expect(res.status()).toBe(403);

        // And signed-out requests are refused
        const anon = await request.post('/api/listings', { data: { title: 'Sneaky' } });
        expect(anon.status()).toBe(401);
    });
});
