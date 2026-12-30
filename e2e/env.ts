// Settings shared by the Playwright config, global setup and tests.
// Nothing here is a real secret: the database is a throwaway local one and
// emails go to a local mock of the Resend API.

export const E2E_PORT = Number(process.env.E2E_PORT || 3100);
export const MOCK_RESEND_PORT = Number(process.env.E2E_MOCK_RESEND_PORT || 4010);
export const MOCK_SUMUP_PORT = Number(process.env.E2E_MOCK_SUMUP_PORT || 4011);
export const MOCK_SMS_PORT = Number(process.env.E2E_MOCK_SMS_PORT || 4012);
export const BASE_URL = `http://localhost:${E2E_PORT}`;

export const E2E_DATABASE_URL =
    process.env.E2E_DATABASE_URL || 'mongodb://localhost:27018/maidenhead_e2e?replicaSet=rs0&directConnection=true';

export const HOST = { name: 'Hannah Host', email: 'host@example.test', password: 'host-password-123' };
export const CLEANER = { name: 'Cleo Cleaner', email: 'cleaner@example.test', password: 'cleaner-password-123' };
export const STAFF_OUTSIDER = { name: 'Nina Notadmin', email: 'user@example.test', password: 'user-password-123' };

export const appEnv: Record<string, string> = {
    DATABASE_URL: E2E_DATABASE_URL,
    NEXTAUTH_URL: BASE_URL,
    NEXTAUTH_SECRET: 'e2e-only-secret',
    RESEND_API_KEY: 're_e2e_placeholder',
    RESEND_BASE_URL: `http://localhost:${MOCK_RESEND_PORT}`,
    EMAIL_FROM_NAME: 'Maidenhead Central',
    EMAIL_FROM_ADDRESS: 'bookings@example.test',
    ADMIN_EMAILS: HOST.email,
    DOOR_CODE_SECRET: 'e2e-door-code-secret-not-real',
    BANK_ACCOUNT_NAME: 'Test Host',
    BANK_SORT_CODE: '00-00-00',
    BANK_ACCOUNT_NUMBER: '00000000',
    SUMUP_API_KEY: 'sup_sk_e2e_placeholder',
    SUMUP_MERCHANT_CODE: 'ME2ETEST',
    SUMUP_API_URL: `http://localhost:${MOCK_SUMUP_PORT}`,
    SMS_WORKS_TOKEN: 'sms-e2e-placeholder',
    SMS_WORKS_API_URL: `http://localhost:${MOCK_SMS_PORT}`,
    CRON_SECRET: 'e2e-cron-secret',
    NEXT_TELEMETRY_DISABLED: '1',
};

// Nothing listens there, so the running site can't reach Airbnb and its
// calendar counts as unreachable. Not for the build, which downloads fonts.
export const OFFLINE = 'HTTPS_PROXY=http://127.0.0.1:9 https_proxy=http://127.0.0.1:9 NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1';
