import { isNoise, reportFailedRequest, reportFromBrowser } from '@/app/libs/reportFromBrowser';

// Runs in the browser before the page starts: tells us about errors visitors get.

const scriptError = (error: unknown, fallback: string) => {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? fallback);
    if (!isNoise(message, error instanceof Error ? error.stack : '')) reportFromBrowser({ kind: 'script', message });
};
window.addEventListener('error', (event) => scriptError(event.error, event.message));
window.addEventListener('unhandledrejection', (event) => {
    // A failed request is reported below
    if (!event.reason?.isAxiosError) scriptError(event.reason, 'Unknown');
});

let leaving = false;
window.addEventListener('pagehide', () => { leaving = true; });
window.addEventListener('pageshow', () => { leaving = false; });

// Every form and button on the site sends its request through XMLHttpRequest (axios)
const open = XMLHttpRequest.prototype.open as (...args: unknown[]) => void;
XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    const report = () => {
        if (!leaving) reportFailedRequest(method, String(url), this.status, this.status >= 500 ? this.responseText : '');
    };
    this.addEventListener('load', report);
    this.addEventListener('error', report);
    return open.call(this, method, url, ...rest);
} as typeof XMLHttpRequest.prototype.open;
