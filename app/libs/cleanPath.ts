// A page's address, safe to put in an email: no "?..." part (password reset
// links keep their secret there), and no private payment, review or calendar links.
export function cleanPath(address: string): string {
    const path = address.replace(/^https?:\/\/[^/?#]+/i, '').split(/[?#]/)[0] || '/';
    return path
        .replace(/\/(pay|review|export)\/[^/]+/g, '/$1/[private link]')
        .replace(/\/[0-9a-f]{24}(?=\/|$)/gi, '/[id]')
        .replace(/\/[^/\s]{40,}/g, '/[long]')
        .slice(0, 200);
}
