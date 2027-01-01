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
        // Old links still land on the one Bookings page
        await page.goto('/requests');
        await expect(page).toHaveURL(/\/bookings$/);
        await expect(page.getByRole('heading', { name: 'Waiting for you' })).toBeVisible();
        await expect(page.getByText('Gary Guest')).toBeVisible();

        await page.getByRole('button', { name: 'Accept', exact: true }).click();
        await expect(page.getByRole('dialog').getByText('Accepting will block these dates.')).toBeVisible();
        await page.getByRole('dialog').getByRole('button', { name: 'Accept', exact: true }).click();
        // Airbnb can't be reached in tests, so the host is told to look there first
        await expect(page.getByRole('dialog').getByRole('alert')).toContainText("couldn't check the Airbnb calendar");
        await page.getByRole('button', { name: 'Accept anyway' }).click();
        await expect(page.getByText('Request accepted')).toBeVisible();

        // Guest gets a link to pay and a reference
        const accepted = await emailTo(GUEST_EMAIL, 'accepted');
        expect(accepted.html).toContain('Pay by bank transfer');
        expect(accepted.html).toMatch(/MC1AA\d{4}[2-9A-HJKMNP-Z]{2}/); // MC, postcode end, check-in MMDD, code
        expect(accepted.html).toMatch(/\/pay\/[a-f0-9]{24}-[a-f0-9]{32}"/); // and a link to pay

        // It moves to Upcoming, opened so payment and the door code are right there
        await expect(page.getByRole('heading', { name: 'Waiting for you' })).toHaveCount(0);
        await expect(page.getByTestId('booking-row').filter({ hasText: 'Gary Guest' }).getByText('Awaiting payment')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Copy payment link' })).toBeVisible();

        await page.getByRole('button', { name: 'Mark as paid' }).click();
        await expect(page.getByText('Marked as paid')).toBeVisible();
        await expect(page.getByText(/^Paid \d/)).toBeVisible();

        // Guest gets a receipt (#60), and the panel says so
        const receipt = await emailTo(GUEST_EMAIL, 'Payment received');
        expect(receipt.html).toContain('Keep this email as your receipt');
        await expect(page.getByText(/^Receipt sent/)).toBeVisible();

        await page.getByRole('button', { name: 'Generate' }).click();
        await expect(page.getByText(/Door code set to \d{4}/)).toBeVisible();

        // Not check-in day yet, so no check-in email
        await expect(page.getByText(/Sends automatically 30 minutes before check-in/)).toBeVisible();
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
        // The menu sometimes closes again right after opening (about 1 run in
        // 3 in the cloud container), so retry opening it
        await expect(async () => {
            await openUserMenu(page);
            await page.getByRole('button', { name: 'Homes' }).click({ timeout: 2000 });
            await expect(page).toHaveURL(/\/listings$/, { timeout: 3000 });
        }).toPass({ timeout: 20000 });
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
        await price.fill('175.50');
        // Extra guest pricing (#89): £20 a night per guest over 2
        await page.getByRole('spinbutton', { name: /Guests included/ }).fill('2');
        await page.getByRole('spinbutton', { name: /Extra guest fee/ }).fill('20');
        await page.getByRole('spinbutton', { name: /^Cleaning fee/ }).fill('160');

        // Leaving with unsaved changes asks first; cancelling stays on the page
        let warning = '';
        page.once('dialog', (dialog) => { warning = dialog.message(); void dialog.dismiss(); });
        await page.getByRole('link', { name: /All listings/ }).click();
        await expect.poll(() => warning).toContain('unsaved changes');
        await expect(page).toHaveURL(/\/manage/);
        await expect(price).toHaveValue('175.50');

        await page.getByRole('button', { name: 'Save Changes' }).click();
        await expect(page.getByText('Listing updated successfully')).toBeVisible();

        // A host discount: 10% off stays of 2+ nights
        const addDiscount = page.getByRole('form', { name: 'Add a discount' });
        await addDiscount.getByLabel('Name guests see').fill('Test offer');
        await addDiscount.getByLabel('Percentage', { exact: true }).fill('5');
        await addDiscount.getByLabel(/Minimum nights/).fill('2');
        await addDiscount.getByRole('button', { name: 'Add discount' }).click();
        await expect(page.getByText('Discount added')).toBeVisible();
        await expect(page.getByRole('list', { name: 'Discounts' })).toContainText('5% off, stays of 2+ nights');

        // Discounts can be edited in place
        await page.getByRole('button', { name: 'Edit Test offer' }).click();
        const editDiscount = page.getByRole('form', { name: 'Edit discount' });
        await expect(editDiscount.getByLabel('Name guests see')).toHaveValue('Test offer');
        await editDiscount.getByLabel('Percentage', { exact: true }).fill('10');
        await editDiscount.getByRole('button', { name: 'Save discount' }).click();
        await expect(page.getByText('Discount updated')).toBeVisible();
        await expect(page.getByRole('list', { name: 'Discounts' })).toContainText('10% off, stays of 2+ nights');

        // An extra guests can tick
        const addExtra = page.getByRole('form', { name: 'Add an extra' });
        await addExtra.getByLabel('Name').fill('Cot');
        await addExtra.getByLabel('Price (£)').fill('12');
        await addExtra.getByRole('button', { name: 'Add extra' }).click();
        await expect(page.getByText('Extra added')).toBeVisible();
        await page.getByRole('button', { name: 'Edit Cot' }).click();
        const editExtra = page.getByRole('form', { name: 'Edit extra' });
        await editExtra.getByLabel('Price (£)').fill('15');
        await editExtra.getByRole('button', { name: 'Save extra' }).click();
        await expect(page.getByText('Extra updated')).toBeVisible();
        await expect(page.getByRole('list', { name: 'Extras' })).toContainText('£15 per stay');
        await addExtra.getByLabel('Name').fill('High chair');
        await addExtra.getByLabel('Price (£)').fill('0');
        await addExtra.getByRole('button', { name: 'Add extra' }).click();
        await page.getByRole('button', { name: 'Remove High chair' }).click();
        await expect(page.getByText('Extra removed')).toBeVisible();
        await expect(page.getByRole('list', { name: 'Extras' }).getByRole('listitem')).toHaveCount(1);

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
        // Cards show the minimum stay's total: 2 × £175.50 less the 10% offer, + £160 cleaning, less 5%
        await expect(page.getByText('£452.10').first()).toBeVisible();
    });

    test('host blocks dates and adds a direct booking (#46, #49)', async ({ page }) => {
        // The 20th-23rd and 25th-27th of next month, clear of the guest's 10th-13th
        const now = new Date();
        const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
        const day = (d: number) => new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), d)).toISOString().slice(0, 10);

        await logIn(page, HOST);
        await page.goto('/listings');
        await page
            .getByRole('article')
            .filter({ hasText: 'Stonefield Park' })
            .getByRole('button', { name: 'Manage Listing' })
            .click();
        await page.getByRole('link', { name: 'Block dates' }).click();

        await page.getByLabel('First night').fill(day(20));
        await page.getByLabel('Open again on').fill(day(23));
        await page.getByLabel(/^Note/).fill('Boiler service');
        await page.getByRole('button', { name: 'Block these dates' }).click();
        await expect(page.getByText('Dates blocked')).toBeVisible();
        await expect(page.getByText('Boiler service')).toBeVisible();

        // A block can be kept off the calendar Airbnb reads
        await page.getByLabel('First night').fill(day(15));
        await page.getByLabel('Open again on').fill(day(17));
        await page.getByLabel('Only block on this website, and leave Airbnb open').check();
        await page.getByRole('button', { name: 'Block these dates' }).click();
        await expect(page.getByText('Blocked on this website only')).toBeVisible();
        await expect(page.getByLabel('Only block on this website, and leave Airbnb open')).not.toBeChecked();
        if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });

        // Overlapping dates are refused
        await page.getByLabel('First night').fill(day(22));
        await page.getByLabel('Open again on').fill(day(24));
        await page.getByRole('button', { name: 'Block these dates' }).click();
        await expect(page.getByText(/already booked or blocked/)).toBeVisible();

        await page.getByRole('radio', { name: 'Add a booking' }).click();
        await page.getByLabel('Check-in', { exact: true }).fill(day(25));
        await page.getByLabel('Check-out', { exact: true }).fill(day(27));
        await page.getByLabel('Guest name').fill('Phone Guest');
        await page.getByLabel(/^Total price/).fill('320');
        await page.getByRole('button', { name: 'Add booking' }).click();
        await expect(page.getByText('Booking added')).toBeVisible();

        // Hand-added entries can be edited
        await page.getByRole('button', { name: /^Edit Phone Guest/ }).click();
        await expect(page.getByLabel('Guest name')).toHaveValue('Phone Guest');
        await expect(page.getByLabel('Check-in', { exact: true })).toHaveValue(day(25));
        await page.getByLabel(/^Note/).fill('Paid by transfer');
        await page.getByRole('button', { name: 'Update booking' }).click();
        await expect(page.getByText('Booking updated')).toBeVisible();
        await expect(page.getByText('Paid by transfer')).toBeVisible();

        // The direct booking shows on Bookings; blocked dates don't (they're not bookings)
        await page.goto('/bookings');
        const phoneRow = page.getByTestId('booking-row').filter({ hasText: 'Phone Guest' });
        await expect(phoneRow.getByText('Booked directly')).toBeVisible();
        await phoneRow.getByRole('button', { expanded: false }).click();
        await expect(phoneRow.getByText('Paid by transfer')).toBeVisible();
        await expect(page.getByTestId('booking-row').filter({ hasText: 'Blocked' })).toHaveCount(0);

        // Calendar (#48): next month shows both, on the Stonefield row
        await page.goto('/calendar');
        await page.getByRole('button', { name: 'Next month' }).click();
        const stonefieldRow = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Stonefield Park/ }) });
        await expect(stonefieldRow.getByText('Phone Guest', { exact: true }).first()).toBeVisible();
        await expect(stonefieldRow.getByText('Blocked', { exact: true }).first()).toBeVisible();
        await expect(stonefieldRow.getByRole('rowheader')).toContainText(/\d+ nights booked/);

        // Earnings (#79): next month's direct booking and the guest's accepted stay
        await page.goto(`/earnings?year=${next.getUTCFullYear()}`);
        await expect(page.getByRole('heading', { name: 'Earnings', level: 1 })).toBeVisible();
        const monthRow = page.getByRole('row').filter({
            has: page.getByRole('rowheader', { name: new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(next), exact: true }),
        });
        await expect(monthRow.getByRole('cell').nth(1)).toHaveText('£320'); // Direct
        await expect(monthRow.getByRole('cell').nth(0)).not.toHaveText('£0'); // Website (the guest's paid stay)

        // Analytics: the same months on a chart
        await page.goto('/insights');
        await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible();
        await expect(page.getByText("Visitor figures can't be loaded right now")).toBeVisible(); // not set up in tests
        await page.getByRole('navigation', { name: 'Analytics' }).getByRole('link', { name: 'Bookings' }).click();
        await expect(page.getByRole('heading', { name: 'By home' })).toBeVisible();
        await page.goto(`/insights?year=${next.getUTCFullYear()}`);
        await page.getByText('Show the numbers').click();
        await expect(page.getByRole('row').filter({
            has: page.getByRole('rowheader', { name: new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(next), exact: true }),
        }).getByRole('cell').first()).not.toHaveText('£0');
        await page.getByRole('button', { name: /^Revenue/ }).click();
        await page.getByRole('button', { name: /^January: £/ }).click();
        await expect(page.getByText(/^January: £/)).toBeVisible();

        // Guests can't pick those nights, and the public page doesn't leak the name or note
        await page.goto('/');
        await listingCards(page).getByRole('link').click();
        await expect(page.getByText('For up to 2 guests · ')).toBeVisible();
        const html = await page.content();
        expect(html).not.toContain('Phone Guest');
        expect(html).not.toContain('Boiler service');
        await page.locator('button.rdrNextButton').click();
        for (const n of [21, 22, 26]) {
            const cell = page
                .locator('button.rdrDay:not(.rdrDayPassive)')
                .filter({ has: page.locator('span.rdrDayNumber', { hasText: new RegExp(`^${n}$`) }) })
                .first();
            await expect(cell).toHaveClass(/rdrDayDisabled/);
        }

        // Prices: the host's offer, then the direct discount
        const freeDays = page.locator('button.rdrDay:not(.rdrDayPassive):not(.rdrDayDisabled)');
        await freeDays.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^2$/ }) }).first().click();
        await freeDays.filter({ has: page.locator('span.rdrDayNumber', { hasText: /^4$/ }) }).first().click();
        await page.getByLabel('Guests', { exact: true }).selectOption('2');
        // 2 × £175.50 = £351, less 10% (£35.10) = £315.90, + £160 cleaning, less 5% (£23.80)
        await expect(page.getByText('Test offer')).toBeVisible();
        await expect(page.getByText('−£35.10')).toBeVisible();
        await expect(page.getByText('Cleaning fee').first()).toBeVisible();
        await expect(page.getByTestId('stay-total')).toHaveText('£452.10');
        // The cancellation policy is a small box that opens the full policy
        await page.getByRole('button', { name: /Cancellation policy/ }).click();
        const policy = page.getByRole('dialog', { name: 'Cancellation policy' });
        await expect(policy).toContainText('at least 6 weeks before check-in for a full refund');
        await policy.getByRole('button', { name: 'Close' }).click();
        await expect(policy).toBeHidden();

        // Ticking the cot in the booking form adds £15
        await page.getByRole('button', { name: 'Reserve' }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByRole('checkbox', { name: /Cot/ }).check();
        await expect(dialog.getByText('£467.10')).toBeVisible();

        // Searching for 4 guests shows the 4-guest price (2 extra × £20)
        await page.goto('/?guestCount=4');
        const card = listingCards(page).first();
        // The 2-night total before the 10% offer is struck through, cleaning included
        await expect(card).toContainText('Was £561.45, now £520.50 for 2 nights, 4 guests');
        // The host's offer shows on the card
        await expect(card).toContainText('10% off');
        await expect(card).toContainText('Test offer');
        await expect(card).not.toContainText('2+ nights'); // minimum nights aren't spelled out on cards
    });

    test('rooms, access, pets and charges show on the listing page', async ({ page }) => {
        await logIn(page, HOST);
        await page.goto('/listings/stonefield-park/manage');
        const rooms = page.getByRole('form', { name: 'Rooms and access' });
        await rooms.getByRole('button', { name: 'Add a room' }).click();
        await rooms.getByRole('group', { name: 'Bedroom 1' }).getByLabel("What's in it").fill('King bed');
        await rooms.getByRole('button', { name: 'Add a room' }).click();
        const second = rooms.getByRole('group', { name: 'Bedroom 2' });
        await second.getByLabel("What's in it").fill('Double bed');
        await second.getByLabel('Costs extra').check();
        await rooms.getByLabel(/^Guests who get a made-up bed/).fill('3');
        await rooms.getByLabel(/^Access/).fill('One step at the door\nA ramp is provided');
        await rooms.getByRole('button', { name: 'Save rooms' }).click();
        await expect(page.getByText('Rooms saved')).toBeVisible();

        const checkIn = page.locator('#check-in');
        await expect(checkIn.getByLabel(/^House rules/)).toHaveValue(/Quiet hours/);
        await checkIn.getByLabel(/^House rules/).fill('## Noise\nQuiet hours 23:00 to 07:00');
        await checkIn.getByLabel('Pets').selectOption('No pets');
        await checkIn.getByRole('button', { name: 'Add a charge' }).click();
        await checkIn.getByLabel('What for').fill('Early check-in');
        await checkIn.getByRole('button', { name: 'Save check-in details' }).click();
        await expect(page.getByText('Fill in both boxes for the charge "Early check-in"')).toBeVisible();
        await checkIn.getByLabel('Cost', { exact: true }).fill('£20 an hour');
        await checkIn.getByRole('button', { name: 'Save check-in details' }).click();
        await expect(page.getByText('Check-in details saved')).toBeVisible();

        await page.goto('/listings/stonefield-park');
        await expect(page.getByText('Sleeps 3, plus 1 on a sofa bed')).toBeVisible();
        await expect(page.getByText('2 bedrooms, plus 1 optional')).toBeVisible();
        await expect(page.getByText('King bed')).toHaveCount(0); // hidden until it's opened
        await page.getByRole('button', { name: /^Beds and bathrooms/ }).click();
        const list = page.getByRole('dialog', { name: 'Beds and bathrooms' });
        await expect(list.getByRole('listitem').filter({ hasText: 'Bedroom 1' })).toHaveText('Bedroom 1King bed');
        await expect(list.getByRole('listitem').filter({ hasText: 'Bedroom 2' })).toContainText('Not included in the price');
        await list.getByRole('button', { name: 'Close' }).click();
        await expect(list).toHaveCount(0);
        await expect(page.getByRole('region', { name: 'Access' }).getByRole('listitem')).toHaveCount(2);
        await expect(page.getByRole('link', { name: "Read Stonefield Park's reviews on Airbnb" })).toHaveAttribute('href', /airbnb\.co\.uk\/rooms/);
        await page.getByRole('button', { name: /^House rules/ }).click();
        const dialog = page.getByRole('dialog', { name: 'House rules' });
        await expect(dialog.getByRole('heading', { name: 'Noise' })).toBeVisible();
        await expect(dialog.getByText('No pets')).toBeVisible();
        await expect(dialog.getByRole('table', { name: 'Charges' }).getByRole('row', { name: 'Early check-in £20 an hour' })).toBeVisible();
    });

    test('the manage page keeps the name of the home in view', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 664 });
        await logIn(page, HOST);
        await page.goto('/listings/stonefield-park/manage');
        await expect(page.getByRole('heading', { name: 'Stonefield Park', level: 1 })).toBeVisible();
        await expect(page.getByTestId('editing-home')).toHaveCount(0);
        await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'What it has' }).click();
        await expect(page.getByTestId('editing-home')).toHaveText('Stonefield Park');
        await expect(page.getByTestId('editing-home')).toBeInViewport();
        await expect(page.getByRole('heading', { name: 'What this home has' })).toBeInViewport();
    });

    test('non-admins cannot manage listings', async ({ page, request }) => {
        await logIn(page, STAFF_OUTSIDER);
        await openUserMenu(page);
        await expect(page.getByRole('button', { name: 'Homes' })).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Saved homes' })).toHaveCount(0);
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
