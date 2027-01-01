import { expect, test } from '@playwright/test';

import { HOST } from './env';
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

test('the footer links to our Instagram page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('footer').getByRole('link', { name: 'Instagram' }))
        .toHaveAttribute('href', 'https://www.instagram.com/maidenheadcentral');
});

test('the WhatsApp button uses the number set on the Team page, and hides without one', async ({ page }) => {
    const button = page.getByRole('link', { name: 'Ask a question on WhatsApp' });
    const href = (number: string, about: string) => `https://wa.me/${number}?text=${encodeURIComponent(`Hi, I have a question about ${about}`)}`;
    const save = async (message: string) => {
        await page.getByRole('form', { name: 'WhatsApp' }).getByRole('button', { name: 'Save' }).click();
        await expect(page.getByText(message)).toBeVisible();
    };

    // Visitors can't read or change it
    expect((await page.request.get('/api/settings/whatsapp')).ok()).toBe(false);
    expect((await page.request.put('/api/settings/whatsapp', { data: { number: '07700 900999', homes: [] } })).ok()).toBe(false);

    for (const path of ['/listings/stonefield-park', '/contact']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(button).toHaveCount(0);
    }
    await page.goto('/privacy');
    await expect(page.getByText('WhatsApp')).toHaveCount(0);

    // Numbers from 07700 900 are reserved by Ofcom for examples
    await logIn(page, HOST);
    await page.goto('/team');
    const shared = page.getByLabel('Number', { exact: true });
    await shared.fill('07700 90012');
    await save('Check the number.');
    await shared.fill('07700 900123');
    await save('WhatsApp number saved');

    await page.goto('/listings/stonefield-park');
    await expect(button).toHaveAttribute('href', href('447700900123', 'Stonefield Park'));
    await page.goto('/privacy');
    await expect(page.getByText('WhatsApp').first()).toBeVisible();

    // A number for one home leaves the contact page on the shared one
    await page.goto('/team');
    await page.getByLabel('Use a different number for some homes').check();
    await page.getByRole('form', { name: 'WhatsApp' }).getByLabel('Stonefield Park').fill('+44 7700 900456');
    await save('WhatsApp number saved');
    await page.goto('/listings/stonefield-park');
    await expect(button).toHaveAttribute('href', href('447700900456', 'Stonefield Park'));
    await page.goto('/contact');
    await expect(button).toHaveAttribute('href', href('447700900123', 'staying with you'));

    // Emptying it hides the button again
    await page.goto('/team');
    await expect(page.getByLabel('Use a different number for some homes')).toBeChecked(); // loaded
    await page.getByLabel('Use a different number for some homes').uncheck();
    await page.getByLabel('Number', { exact: true }).fill('');
    await save('WhatsApp button hidden');
    await page.goto('/listings/stonefield-park');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(button).toHaveCount(0);
});

test('visitors reach About, FAQs and Contact from the menu', async ({ page }) => {
    const openMenu = () => page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.locator('#user-menu');

    await page.goto('/');
    await openMenu();
    await menu.getByRole('link', { name: 'About us' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'About us' })).toBeVisible();
    await expect(page.getByRole('link', { name: "Read Stonefield Park's reviews on Airbnb" })).toHaveAttribute('href', /airbnb\.co\.uk\/rooms\//);

    await openMenu();
    await menu.getByRole('link', { name: 'FAQs' }).click();
    await expect(page.getByRole('heading', { name: 'Can I bring a pet?' })).toBeVisible();

    await openMenu();
    await menu.getByRole('link', { name: 'Contact us' }).click();
    await expect(page.getByRole('heading', { name: 'Contact details' })).toBeVisible();

    // Hosts keep their own shorter menu
    await logIn(page, HOST);
    await openMenu();
    await expect(menu.getByRole('button', { name: 'Bookings' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'FAQs' })).toHaveCount(0);
});

test('visitors can turn off visit counting on the privacy page', async ({ page }) => {
    await page.goto('/privacy');
    const counting = page.getByLabel('Count my visits on this browser');
    await expect(counting).toBeChecked();
    await counting.uncheck();
    await expect(page.getByText('Your visits aren’t counted.')).toBeVisible();
    await page.reload();
    await expect(counting).not.toBeChecked();
    await counting.check();
    await expect(page.getByText('Your visits aren’t counted.')).toHaveCount(0);
});
