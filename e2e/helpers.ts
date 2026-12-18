import { expect, Page } from '@playwright/test';

import { MOCK_RESEND_PORT } from './env';
import type { SentEmail } from './mockResend';

const mockUrl = `http://localhost:${MOCK_RESEND_PORT}/__emails`;

export async function sentEmails(): Promise<SentEmail[]> {
    const res = await fetch(mockUrl);
    return res.json();
}

export async function clearEmails() {
    await fetch(mockUrl, { method: 'DELETE' });
}

export async function emailTo(address: string, subjectPart: string): Promise<SentEmail> {
    let found: SentEmail | undefined;
    await expect
        .poll(async () => {
            found = (await sentEmails()).find((e) => e.to.includes(address) && e.subject.includes(subjectPart));
            return !!found;
        }, { message: `email to ${address} about "${subjectPart}"` })
        .toBe(true);
    return found!;
}

// Listing cards on the homepage ("Our homes")
export function listingCards(page: Page) {
    return page.getByRole('article');
}

// Opens the user menu if it isn't already open
export async function openUserMenu(page: Page) {
    const open = page.getByRole('button', { name: /^(Log out|Log in)$/ });
    if (await open.first().isVisible()) return;
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(open.first()).toBeVisible();
}

export async function logIn(page: Page, user: { email: string; password: string }) {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.locator('#email').fill(user.email);
    await page.locator('#password').fill(user.password);
    // Pressing Enter in the password field logs in, like a normal form
    await page.locator('#password').press('Enter');
    await expect(page.getByText("You're logged in.")).toBeVisible();
    // The page refreshes after logging in and the user menu is set up again
    // for the signed-in user. Wait for that, or a click on the menu can land
    // on the old one and the menu closes again straight away.
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0);
}
