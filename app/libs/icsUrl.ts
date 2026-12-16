// Calendar feed URLs are fetched by the server, so only accept https URLs on
// known calendar providers. Anything else could be used to make the server
// request internal or arbitrary hosts (SSRF).

const ALLOWED_HOST_PATTERNS: RegExp[] = [
    /^(www\.)?airbnb\.[a-z]{2,3}(\.[a-z]{2})?$/, // airbnb.com, airbnb.co.uk, ...
    /^([a-z0-9-]+\.)*booking\.com$/,
    /^([a-z0-9-]+\.)*vrbo\.com$/,
    /^([a-z0-9-]+\.)*homeaway\.[a-z.]+$/,
    /^calendar\.google\.com$/,
];

// Extra hosts can be allowed without a code change, e.g.
// ICS_ALLOWED_HOSTS="ical.example.com,calendar.example.org"
function extraAllowedHosts(): string[] {
    return (process.env.ICS_ALLOWED_HOSTS || '')
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean);
}

export const ICS_URL_ERROR =
    'Calendar URL must be an https link from Airbnb, Booking.com, Vrbo or Google Calendar';

export function isAllowedIcsUrl(value: unknown): value is string {
    if (typeof value !== 'string' || value.length > 2048) return false;

    let url: URL;
    try {
        url = new URL(value.trim());
    } catch {
        return false;
    }

    if (url.protocol !== 'https:') return false;
    if (url.username || url.password) return false;
    if (url.port && url.port !== '443') return false;

    const host = url.hostname.toLowerCase();
    return (
        ALLOWED_HOST_PATTERNS.some((pattern) => pattern.test(host)) ||
        extraAllowedHosts().includes(host)
    );
}

export function assertAllowedIcsUrl(value: unknown): asserts value is string {
    if (!isAllowedIcsUrl(value)) {
        throw new Error(ICS_URL_ERROR);
    }
}
