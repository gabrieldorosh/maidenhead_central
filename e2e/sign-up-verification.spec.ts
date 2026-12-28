import { expect, test } from '@playwright/test';

import { emailTo, openUserMenu, sentEmails } from './helpers';

// Sign-up needs a confirmed email before you can sign in.

const NEW_USER = { name: 'Vera Verify', email: 'vera@example.test', password: 'vera-password-123' };

async function submitLogIn(page: import('@playwright/test').Page) {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.locator('#email').fill(NEW_USER.email);
    await page.locator('#password').fill(NEW_USER.password);
    await page.getByRole('dialog').getByRole('button', { name: 'Log in', exact: true }).click();
}

test('a new account must confirm its email before signing in', async ({ page }) => {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Sign up', exact: true }).click();
    await page.locator('#name').fill(NEW_USER.name);
    await page.locator('#email').fill(NEW_USER.email);
    await page.locator('#password').fill(NEW_USER.password);
    await page.locator('#password').press('Enter'); // Enter submits the form
    await expect(page.getByText(/emailed a link to vera@example.test/)).toBeVisible();

    await emailTo(NEW_USER.email, 'Confirm your email');

    // Signing in before confirming is refused
    await submitLogIn(page);
    await expect(page.getByText('Please confirm your email first.', { exact: false })).toBeVisible();
    await expect(page.getByText("You're logged in.")).not.toBeVisible();

    // Use the newest link (signing in may have sent a fresh one)
    const latest = (await sentEmails())
        .filter((e) => e.to.includes(NEW_USER.email) && e.subject.includes('Confirm your email'))
        .at(-1)!;
    const link = latest.html.match(/href="([^"]*\/api\/verify-email\?token=[^"]+)"/)![1];

    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Email confirmed' })).toBeVisible();

    // The link only works once
    await page.goto(link);
    await expect(page.getByRole('heading', { name: "This link doesn't work" })).toBeVisible();

    await submitLogIn(page);
    await expect(page.getByText("You're logged in.")).toBeVisible();
});

test('a wrong password is explained under the box', async ({ page }) => {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.locator('#email').fill('nobody@example.test');
    await page.locator('#password').fill('not-the-password');
    await page.locator('#password').press('Enter');
    await expect(page.locator('#password-error')).toContainText("That email or password isn't right");
    await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Invalid credentials')).toHaveCount(0);
});
