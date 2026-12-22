import { defineConfig, devices } from '@playwright/test';

import { appEnv, BASE_URL, E2E_PORT, OFFLINE } from './e2e/env';

// End-to-end tests (#65, #66). They need a local MongoDB replica set:
//   npm run e2e:db     (starts one in Docker on port 27018)
//   npm run e2e
// The app is built and started against that database, with emails sent to
// a local mock of the Resend API.

export default defineConfig({
    testDir: './e2e',
    testMatch: '**/*.spec.ts',
    // The journeys share one database and build on each other
    fullyParallel: false,
    workers: 1,
    retries: process.env.CI ? 1 : 0,
    timeout: 60_000,
    reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
    globalSetup: './e2e/global-setup.ts',
    use: {
        baseURL: BASE_URL,
        trace: 'off',
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command: process.env.E2E_SKIP_BUILD
            ? `${OFFLINE} npx next start -p ${E2E_PORT}`
            : `npx next build && ${OFFLINE} npx next start -p ${E2E_PORT}`,
        url: BASE_URL,
        env: appEnv,
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
    },
});
