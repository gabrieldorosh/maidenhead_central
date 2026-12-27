// Optional password for the whole demo site (DEMO_SITE_PASSWORD). The browser
// asks for it once (any user name), using HTTP Basic authentication. Scheduled
// jobs are let through: they check their own CRON_SECRET.

const OPEN_PATHS = ['/api/cron/', '/api/calendar/cron', '/api/demo/reset'];

// SumUp's message that a card payment changed; the link carries its own token
const SUMUP_CALLBACK = /^\/api\/pay\/[^/]+\/sumup$/;

export function isOpenPath(pathname: string): boolean {
    return SUMUP_CALLBACK.test(pathname) || OPEN_PATHS.some((path) => pathname === path.replace(/\/$/, '') || pathname.startsWith(path));
}

// True when the Authorization header carries the right password
export function hasDemoPassword(authorization: string | null, password: string): boolean {
    if (!authorization?.startsWith('Basic ')) return false;
    let decoded = '';
    try {
        decoded = atob(authorization.slice('Basic '.length).trim());
    } catch {
        return false;
    }
    const given = decoded.slice(decoded.indexOf(':') + 1);
    if (given.length !== password.length) return false;
    let diff = 0;
    for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ password.charCodeAt(i);
    return diff === 0;
}
