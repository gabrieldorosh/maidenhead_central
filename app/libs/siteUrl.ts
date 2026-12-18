// The site's public address for links and images in emails. Set
// NEXT_PUBLIC_SITE_URL (or NEXTAUTH_URL) per deployment, e.g.
// https://maidenheadcentral.com for live and https://demo.maidenheadcentral.com
// for the demo.
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
    return (env.NEXT_PUBLIC_SITE_URL || env.NEXTAUTH_URL || 'https://maidenhead-central.vercel.app').trim().replace(/\/$/, '');
}

export const emailLogoUrl = () => `${siteUrl()}/images/logo.png`;
