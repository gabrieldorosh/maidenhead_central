import { expect, test, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';

import { CLEANER, E2E_DATABASE_URL, HOST, MOCK_RESEND_PORT } from './env';
import { loginCodes, logIn, openUserMenu } from './helpers';

// Hosts who log in with a password also type a code we email them (#78)

const prisma = new PrismaClient({ datasources: { db: { url: E2E_DATABASE_URL } } });
const outage = (state: 'on' | 'off') => fetch(`http://localhost:${MOCK_RESEND_PORT}/__outage/${state}`);

async function typePassword(page: Page) {
    await page.goto('/');
    await openUserMenu(page);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.locator('#email').fill(HOST.email);
    await page.locator('#password').fill(HOST.password);
    await page.locator('#password').press('Enter');
}

const canOpenBookings = async (page: Page) => (await page.request.get('/api/settings/notifications')).ok();

test.beforeEach(async () => {
    await prisma.loginCode.deleteMany();
    await prisma.loginAttempt.deleteMany();
});
test.afterAll(async () => {
    await prisma.loginCode.deleteMany();
    await prisma.loginAttempt.deleteMany();
    await prisma.$disconnect();
});

test('a host needs the code as well as the password', async ({ page }) => {
    await typePassword(page);
    await expect(page.getByText(`We sent a 6-digit code to ${HOST.email}.`)).toBeVisible();
    await expect(page.locator('#code')).toBeFocused();
    expect(await canOpenBookings(page)).toBe(false);

    const code = (await loginCodes(HOST.email)).at(-1)!;
    await page.locator('#code').fill(code === '000000' ? '111111' : '000000');
    await page.locator('#code').press('Enter');
    await expect(page.getByText("That code isn't right.")).toBeVisible();
    expect(await canOpenBookings(page)).toBe(false);

    // Asking again too soon keeps the first code working
    await page.getByRole('button', { name: 'Send a new code' }).click();
    await expect(page.getByText('less than a minute ago')).toBeVisible();
    await prisma.loginCode.updateMany({ data: { createdAt: new Date(Date.now() - 61_000) } });
    await page.getByRole('button', { name: 'Send a new code' }).click();
    await expect(page.getByText("We've sent a new code.")).toBeVisible();

    await page.locator('#code').fill((await loginCodes(HOST.email)).at(-1)!);
    await page.locator('#code').press('Enter');
    await expect(page.getByText("You're logged in.")).toBeVisible();
    expect(await canOpenBookings(page)).toBe(true);
    expect(await prisma.loginCode.count()).toBe(0);
});

test('hosts can still log in with their password while emails are down', async ({ page }) => {
    await outage('on');
    try {
        await typePassword(page);
        await expect(page.getByText("You're logged in.")).toBeVisible();
        expect(await canOpenBookings(page)).toBe(true);
    } finally {
        await outage('off');
    }
});

test('cleaners are not asked for a code', async ({ page }) => {
    const before = (await loginCodes(CLEANER.email)).length;
    await logIn(page, CLEANER);
    expect(await loginCodes(CLEANER.email)).toHaveLength(before);
});
