// Only follow same-site paths, never another site
export function safePath(value?: string): string {
    if (!value) return '/';
    try {
        // Keep only the path, so a full URL can't send people to another site
        const url = new URL(value, 'http://local');
        const path = url.pathname + url.search;
        return path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/login') ? path : '/';
    } catch {
        return '/';
    }
}
