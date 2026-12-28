// What a page may load. Scripts need the nonce made for that one visit, so
// anything slipped into a page (a description, a guest's message) can't run.
export function contentPolicy(nonce: string, dev = process.env.NODE_ENV === 'development'): string {
    const uploads = 'https://*.cloudinary.com'; // the photo upload window
    return [
        "default-src 'self'",
        // 'self' and the upload address are for browsers too old for strict-dynamic
        `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${uploads}${dev ? " 'unsafe-eval'" : ''}`,
        "style-src 'self' 'unsafe-inline'", // React and the calendar set styles inline
        `img-src 'self' data: blob: ${uploads} https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://*.tile.openstreetmap.org`,
        "font-src 'self'",
        `connect-src 'self' ${uploads}${dev ? ' ws:' : ''}`,
        `frame-src 'self' ${uploads}`,
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'self'",
    ].join('; ');
}
