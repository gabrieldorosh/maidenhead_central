import { expect, test } from '@playwright/test';

import { HOST } from './env';
import { listingCards, logIn } from './helpers';

// Readable web addresses for homes: /listings/stonefield-park

test('hosts can change a web address and earlier links keep working', async ({ page }) => {
    await logIn(page, HOST);
    await page.goto('/listings');
    await page.getByRole('article').filter({ hasText: 'Stonefield Park' }).getByRole('button', { name: /Manage/ }).click();
    await expect(page).toHaveURL(/\/listings\/[a-f0-9]{24}\/manage$/);
    const manageUrl = page.url();
    const idLink = manageUrl.replace('/manage', '');

    // Links with the id land on the readable address, with the search kept
    await page.goto(`${idLink}?guests=3`);
    await expect(page).toHaveURL(/\/listings\/stonefield-park\?guests=3$/);

    const saveAddress = async (value: string) => {
        await page.goto(manageUrl);
        await page.getByRole('textbox', { name: /^Web address/ }).fill(value);
        await page.getByRole('button', { name: 'Save Changes' }).click();
    };

    await saveAddress('Stonefield House');
    await expect(page.getByText('Listing updated successfully')).toBeVisible();
    await expect(page.getByRole('textbox', { name: /^Web address/ })).toHaveValue('stonefield-house');

    await page.goto('/listings/stonefield-park');
    await expect(page).toHaveURL(/\/listings\/stonefield-house$/);
    await expect(page.getByRole('heading', { name: 'Stonefield Park' }).first()).toBeVisible();
    await page.goto('/');
    await expect(listingCards(page).getByRole('link')).toHaveAttribute('href', /^\/listings\/stonefield-house/);

    // Another home's address is refused
    await saveAddress('high-town-road');
    await expect(page.getByText('Another home has used that web address')).toBeVisible();

    // Emptying it goes back to the name, and changing back doesn't loop
    await saveAddress('');
    await expect(page.getByText('Listing updated successfully')).toBeVisible();
    await page.goto('/listings/stonefield-house');
    await expect(page).toHaveURL(/\/listings\/stonefield-park$/);
});

test('hidden homes do not reveal their address', async ({ page }) => {
    await page.goto('/listings/high-town-road');
    await expect(page.getByText('Listing not found')).toBeVisible();
});
