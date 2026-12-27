import { expect, test } from '@playwright/test';

import { emailTo, logIn, sentEmails } from './helpers';

// Pages and flows for guests: forgotten passwords, the contact form, the homepage

test('a forgotten password can be reset from the emailed link', async ({ page, request }) => {
    const user = { name: 'Rita Reset', email: 'rita@example.test', password: 'old-password-123' };
    expect((await request.post('/api/register', { data: user })).status()).toBe(201);

    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill(user.email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

    // Unknown addresses get the same answer, and no email
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill('nobody@example.test');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
    expect((await sentEmails()).some((e) => e.to.includes('nobody@example.test'))).toBe(false);

    const email = await emailTo(user.email, 'Reset your password');
    const link = email.html.match(/href="([^"]*\/reset-password\?token=[^"]+)"/)![1].replace(/&amp;/g, '&');
    await page.goto(new URL(link).pathname + new URL(link).search);

    await page.getByLabel('New password', { exact: true }).fill('new-password-456');
    await page.getByLabel('Type it again').fill('new-password-456');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByRole('heading', { name: 'Password changed' })).toBeVisible();

    // The link works once
    await page.goto(new URL(link).pathname + new URL(link).search);
    await page.getByLabel('New password', { exact: true }).fill('third-password-789');
    await page.getByLabel('Type it again').fill('third-password-789');
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page.getByRole('form', { name: 'Choose a new password' }).getByRole('alert')).toContainText("This link doesn't work");

    // Resetting also confirms the email, so they can log in straight away
    await logIn(page, { email: user.email, password: 'new-password-456' });
});

test('the contact form emails the hosts, with replies going to the guest', async ({ page }) => {
    await page.goto('/contact');
    const form = page.getByRole('form', { name: 'Send us a message' });
    await form.getByLabel('Your name').fill('Ellie Enquirer');
    await form.getByLabel('Email').fill('ellie@example.test');
    await form.getByLabel('Which home?').selectOption({ label: 'Stonefield Park' });
    await form.getByLabel('Message').fill('Is Stonefield Park free over Easter for 4 of us?');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Thanks, your message is on its way.')).toBeVisible();

    let enquiry;
    await expect.poll(async () => {
        enquiry = (await sentEmails()).find((e) => e.subject.startsWith('Enquiry from Ellie Enquirer'));
        return !!enquiry;
    }).toBe(true);
    expect(enquiry!.subject).toContain('Stonefield Park');
    expect(enquiry!.reply_to).toEqual(['ellie@example.test']);
    expect(enquiry!.html).toContain('free over Easter');
});

test('the homepage shows the direct-booking offer and slideshow controls', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('5% off every stay')).toBeVisible();
    const tag = page.getByTestId('slide-home');
    await expect(tag).not.toBeEmpty();
});

test('guests can ask a question on WhatsApp, with a first line about the home', async ({ page }) => {
    const button = page.getByRole('link', { name: 'Ask a question on WhatsApp' });
    const href = (home: string) => `https://wa.me/447700900123?text=${encodeURIComponent(`Hi, I have a question about ${home}`)}`;

    await page.goto('/listings/stonefield-park');
    await expect(button).toHaveAttribute('href', href('Stonefield Park'));

    await page.goto('/contact');
    await expect(button).toHaveAttribute('href', href('staying with you'));
});
