import { expect, test } from '@playwright/test';

import { HOST } from './env';
import { clearEmails, emailTo, sentEmails } from './helpers';

// Visitors' errors are emailed to us (app/libs/errorReports.ts)

test.beforeEach(clearEmails);

test('a failed form and a broken script each send one email, however often they happen', async ({ page }) => {
    await page.route('**/api/enquiries', (route) => route.fulfill({ status: 502, json: { error: 'Please try again later.' } }));
    await page.goto('/contact');
    const sendFromPage = () => page.evaluate(() => new Promise<void>((done) => {
        const xhr = new XMLHttpRequest();
        xhr.onloadend = () => done();
        xhr.open('POST', '/api/enquiries');
        xhr.send('{}');
    }));
    await sendFromPage();
    const form = await emailTo(HOST.email, "the site couldn't do what they asked");
    expect(form.html).toContain('/contact (POST /api/enquiries)');
    expect(form.html).toContain('error 502');

    await page.evaluate(() => { setTimeout(() => { throw new Error('broken for jo@example.test'); }, 0); });
    const script = await emailTo(HOST.email, 'something on a page broke');
    expect(script.html).toContain('broken for [email]');

    // The same fault again, from another visit: counted, not emailed again
    await clearEmails();
    await page.reload();
    const again = page.waitForResponse('**/api/error-report');
    await sendFromPage();
    await again;
    await page.waitForTimeout(500);
    expect((await sentEmails()).filter((e) => e.subject.startsWith('[Alert]'))).toHaveLength(0);
});

test('an ordinary refusal sends nothing', async ({ page }) => {
    await page.route('**/api/enquiries', (route) => route.fulfill({ status: 400, json: { error: 'Enter your name' } }));
    let reports = 0;
    page.on('request', (req) => { if (req.url().endsWith('/api/error-report')) reports++; });
    await page.goto('/contact');
    await page.evaluate(() => new Promise<void>((done) => {
        const xhr = new XMLHttpRequest();
        xhr.onloadend = () => done();
        xhr.open('POST', '/api/enquiries');
        xhr.send('{}');
    }));
    await page.waitForTimeout(300);
    expect(reports).toBe(0);
});
