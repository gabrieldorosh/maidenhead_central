import { execSync } from 'node:child_process';

import { appEnv, E2E_DATABASE_URL, MOCK_RESEND_PORT, MOCK_SMS_PORT, MOCK_SUMUP_PORT } from './env';
import { startMockResend } from './mockResend';
import { startMockSmsWorks } from './mockSmsWorks';
import { startMockSumUp } from './mockSumUp';
import { resetAndSeed } from './seed';

export default async function globalSetup() {
    // Create collections and indexes in the throwaway database
    execSync('npx prisma db push --skip-generate --accept-data-loss', {
        stdio: 'inherit',
        env: { ...process.env, ...appEnv, DATABASE_URL: E2E_DATABASE_URL },
    });
    await resetAndSeed(E2E_DATABASE_URL);

    const server = await startMockResend(MOCK_RESEND_PORT);
    const sumUp = await startMockSumUp(MOCK_SUMUP_PORT);
    const sms = await startMockSmsWorks(MOCK_SMS_PORT);
    return async () => {
        await new Promise((resolve) => sms.close(resolve));
        await new Promise((resolve) => sumUp.close(resolve));
        await new Promise((resolve) => server.close(resolve));
    };
}
