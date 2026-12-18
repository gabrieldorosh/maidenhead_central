// Demo copy of the site (#88). A separate deployment with its own database
// and DEMO_MODE=true: sample homes and bookings, emails kept in an on-site
// inbox (/demo/emails) instead of being sent, and no Airbnb calendar sync.
// Never set DEMO_MODE on the live site.

export function isDemoMode(env: Record<string, string | undefined> = process.env): boolean {
    return env.DEMO_MODE?.trim().toLowerCase() === 'true';
}

// Shown on the demo banner, so anyone trying the demo can sign in
export const DEMO_PASSWORD = 'try-the-demo';

export const DEMO_ACCOUNTS = [
    { key: 'admin', label: 'Host (admin)', name: 'Demo Host', email: 'host@demo.maidenhead.test', role: 'admin' },
    { key: 'cleaner', label: 'Cleaner', name: 'Demo Cleaner', email: 'cleaner@demo.maidenhead.test', role: 'cleaner' },
    { key: 'guest', label: 'Guest', name: 'Demo Guest', email: 'guest@demo.maidenhead.test', role: null },
] as const;

export const DEMO_SYNC_OFF_MESSAGE = 'Calendar sync with Airbnb is turned off in the demo.';
