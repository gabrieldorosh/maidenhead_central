// Tells the server about an error a visitor got in their browser. Used by
// instrumentation-client.ts, so it's on every page: keep it small.

// Not our code, or nothing the visitor would notice: browser add-ons, the
// browsers inside other apps, a page being left, and React quietly redrawing.
const NOISE = [
    /^Script error/i, /ResizeObserver loop/, /extension:\/\//, /AbortError|aborted/i,
    /webkit\.messageHandlers|__gCrWeb|Java (object|bridge)|Object Not Found Matching Id/i,
    /^(TypeError: )?(Failed to fetch|Load failed|NetworkError|cancelled)/i,
    /Minified React error #(418|421|422|423|425)\b/,
];
export const isNoise = (message: string, stack = '') => NOISE.some((pattern) => pattern.test(message)) || /extension:\/\//.test(stack);

const sent = new Set<string>();
const MAX_PER_VISIT = 10;

export interface BrowserError {
    kind: 'page' | 'script' | 'request' | 'login';
    message: string;
    request?: string; // e.g. "POST /api/booking-request"
}

export function reportFromBrowser(error: BrowserError): void {
    const body = JSON.stringify({ ...error, message: error.message.slice(0, 1000), page: location.pathname });
    if (sent.has(body) || sent.size >= MAX_PER_VISIT) return;
    sent.add(body);
    // keepalive: still sent if the visitor leaves straight away
    fetch('/api/error-report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
}

/** An error page was shown. Ones with a digest happened on the server, which has reported them already. */
export function reportErrorPage(error: Error & { digest?: string }): void {
    console.error(error);
    if (!error.digest) reportFromBrowser({ kind: 'page', message: `${error.name}: ${error.message}` });
}

/** A request the page made came back. Refusals (4xx), such as "those dates are taken", aren't errors. */
export function reportFailedRequest(method: string, url: string, status: number, answer: string): void {
    const { origin, pathname } = new URL(url, location.href);
    if (origin !== location.origin || (status > 0 && status < 500)) return;
    // The server's crash page: it has reported that itself. Our own answers are JSON.
    if (status === 500 && !answer.startsWith('{')) return;
    reportFromBrowser({
        kind: 'request',
        message: status ? `The site answered with error ${status}` : "The request didn't get through. Often the visitor's own connection",
        request: `${method.toUpperCase()} ${pathname}`,
    });
}
