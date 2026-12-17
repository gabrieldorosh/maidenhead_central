import { execSync } from 'node:child_process';

import { appEnv, E2E_DATABASE_URL, MOCK_RESEND_PORT } from './env';
import { startMockResend } from './mockResend';
import { resetAndSeed } from './seed';

export default async function globalSetup() {
    // Create collections and indexes in the throwaway database
    execSync('npx prisma db push --skip-generate --accept-data-loss', {
        stdio: 'inherit',
        env: { ...process.env, ...appEnv, DATABASE_URL: E2E_DATABASE_URL },
    });
    await resetAndSeed(E2E_DATABASE_URL);

    const server = await startMockResend(MOCK_RESEND_PORT);
    return async () => {
        await new Promise((resolve) => server.close(resolve));
    };
}
