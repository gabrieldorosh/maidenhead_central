// Pages in the signed-in area, shared by the user menu, the footer (not for
// hosts) and the account navigation (sidebar on desktop, tabs on mobile).
// Each person only sees the pages they can use: hosts get the hosting pages,
// cleaners their schedule, and anyone else their trips.
export type AccountNavIcon = 'bookings' | 'calendar' | 'homes' | 'cleaning' | 'earnings' | 'analytics' | 'team' | 'help' | 'trips';

export interface AccountNavItem {
    href: string;
    label: string;
    icon: AccountNavIcon;
    show: (user: { isAdmin?: boolean; isCleaner?: boolean }) => boolean;
}

const isHost = (u: { isAdmin?: boolean }) => !!u.isAdmin;

export const ACCOUNT_NAV: AccountNavItem[] = [
    { href: '/bookings', label: 'Bookings', icon: 'bookings', show: isHost },
    { href: '/calendar', label: 'Calendar', icon: 'calendar', show: isHost },
    { href: '/listings', label: 'Homes', icon: 'homes', show: isHost },
    { href: '/cleaning', label: 'Cleaning', icon: 'cleaning', show: (u) => !!u.isAdmin || !!u.isCleaner },
    { href: '/earnings', label: 'Earnings', icon: 'earnings', show: isHost },
    // Not /analytics: ad blockers can stop addresses with that word from loading
    { href: '/insights', label: 'Analytics', icon: 'analytics', show: isHost },
    { href: '/team', label: 'Team', icon: 'team', show: isHost },
    { href: '/help', label: 'Help', icon: 'help', show: isHost },
    // Hosts' own bookings are saved under their account, so trips would only repeat them
    { href: '/trips', label: 'My trips', icon: 'trips', show: (u) => !u.isAdmin && !u.isCleaner },
];

export function accountNavFor(user: { isAdmin?: boolean; isCleaner?: boolean } | null | undefined) {
    return user ? ACCOUNT_NAV.filter((item) => item.show(user)) : [];
}

export function isAccountPath(pathname: string) {
    return ACCOUNT_NAV.some((item) => pathname === item.href || (item.href !== '/listings' && pathname.startsWith(item.href + '/')))
        || /^\/listings\/[^/]+\/manage$/.test(pathname);
}

export function isActiveAccountPath(pathname: string, href: string) {
    return pathname === href
        || (href === '/listings' ? /^\/listings\/[^/]+\/manage$/.test(pathname) : pathname.startsWith(href + '/'));
}
