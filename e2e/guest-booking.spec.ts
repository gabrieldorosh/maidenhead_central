import { expect, test } from '@playwright/test';

import { HOST } from './env';
import { clearEmails, emailTo, listingCards } from './helpers';

// Guest journey (#65): browse, pick dates, send a booking request.
// Continued by host-management.spec.ts, which accepts it.

export const GUEST = { name: 'Gary Guest', email: 'guest@example.test', phone: '+44 7700 900123' };

test.describe('guest booking journey', () => {
    test.beforeAll(clearEmails);

    test('homepage shows published listings only', async ({ page }) => {
        await page.goto('/');
        // Cards show location and the minimum stay's total; only Stonefield (2 × £150, less 5%) is published
        await expect(listingCards(page)).toHaveCount(1);
        await expect(listingCards(page)).toContainText('£285 for 2 nights');
        await expect(page.getByText(/£\s*228/)).toHaveCount(0); // High Town Road (2 × £120, less 5%)
    });

    test('public pages never contain secrets', async ({ page }) => {
        await page.goto('/');
        await listingCards(page).getByRole('link').click();
        await expect(page).toHaveURL(/\/listings\/stonefield-park$/);
        await expect(page.getByText('Stonefield Park').first()).toBeVisible();
        const html = await page.content();
        expect(html).not.toContain('e2e-secret-token');
        expect(html).not.toContain('hashedPassword');
        expect(html).not.toContain(HOST.email);
    });

    test('unknown listing links show "not found"', async ({ page }) => {
        await page.goto('/listings/000000000000000000000000');
        await expect(page.getByText('Listing not found')).toBeVisible();
        await page.goto('/listings/not-an-id');
        await expect(page.getByText('Listing not found')).toBeVisible();
    });

    test('guest sends a booking request', async ({ page }) => {
        await page.goto('/');
        await listingCards(page).getByRole('link').click();

        // Pick the 10th to the 13th of next month (3 nights, over the 2-night minimum)
        await page.locator('button.rdrNextButton').click();
        const days = page.locator('button.rdrDay:not(.rdrDayPassive):not(.rdrDayDisabled)');
        await days.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^10$/ }) }).first().click();
        await days.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^13$/ }) }).first().click();
        // House rules and times show; the private check-in details don't
        await page.getByRole('button', { name: /House rules/ }).click();
        const rules = page.getByRole('dialog', { name: 'House rules' });
        await expect(rules.getByText('Check in after 15:00, check out before 10:00')).toBeVisible();
        await expect(rules.getByText(/Quiet hours 23:00 to 07:00/)).toBeVisible();
        await rules.getByRole('button', { name: 'Close' }).click();
        const html = await page.content();
        expect(html).not.toContain('test-wifi-pass');
        expect(html).not.toContain('1 Test Street');

        // No total until the guest says how many are coming
        await expect(page.getByText('Choose how many guests to see the total')).toBeVisible();
        await expect(page.getByTestId('stay-total')).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Reserve' })).toBeDisabled();
        await page.getByLabel('Guests', { exact: true }).selectOption('2');

        // 3 × £150 = £450, less the 5% direct booking discount (£22.50) = £427.50
        await expect(page.getByText('£450').first()).toBeVisible();
        await expect(page.getByText('−£22.50').first()).toBeVisible();
        await expect(page.getByTestId('stay-total')).toHaveText('£427.50');

        await page.getByRole('button', { name: 'Reserve' }).click();
        await expect(page.getByTestId('request-total').getByText('£427.50')).toBeAttached();
        await page.locator('#name').fill(GUEST.name);
        await page.locator('#email').fill(GUEST.email);
        await page.locator('#phone').fill(GUEST.phone);
        await page.getByRole('textbox').last().fill('Looking forward to it!');

        // Can't send without accepting the terms
        await page.getByRole('button', { name: 'Send request' }).click();
        await expect(page.getByText('Please accept the booking terms')).toBeVisible();

        await page.getByRole('checkbox').check();
        await page.getByRole('button', { name: 'Send request' }).click();
        await expect(page.getByText('Thanks, your request is with the host')).toBeVisible();

        // Host is told; guest gets a "received" email
        const hostEmail = await emailTo(HOST.email, 'Stonefield Park');
        expect(hostEmail.html).toContain(GUEST.name);
        expect(hostEmail.html).toContain('£427.50');
        // Also to the address added on the Team page (cleaning.spec runs first)
        await emailTo('owner@example.test', 'Stonefield Park');
        const guestEmail = await emailTo(GUEST.email, '');
        expect(guestEmail.html).toContain('nothing to pay yet');
    });
});
