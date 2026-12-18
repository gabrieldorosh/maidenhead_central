// Pages in the signed-in area, shared by the user menu and the account
// navigation (sidebar on desktop, tabs on mobile). Each person only sees the
// pages they can use.
export interface AccountNavItem {
    href: string;
    label: string;
    group: 'stays' | 'hosting';
    show: (user: { isAdmin?: boolean; isCleaner?: boolean }) => boolean;
}

export const ACCOUNT_NAV: AccountNavItem[] = [
    { href: '/trips', label: 'My trips', group: 'stays', show: () => true },
    { href: '/favourites', label: 'Saved homes', group: 'stays', show: () => true },
    { href: '/requests', label: 'Booking requests', group: 'hosting', show: (u) => !!u.isAdmin },
    { href: '/reservations', label: 'Reservations', group: 'hosting', show: (u) => !!u.isAdmin },
    { href: '/listings', label: 'Manage listings', group: 'hosting', show: (u) => !!u.isAdmin },
    { href: '/earnings', label: 'Earnings', group: 'hosting', show: (u) => !!u.isAdmin },
    { href: '/cleaning', label: 'Cleaning schedule', group: 'hosting', show: (u) => !!u.isAdmin || !!u.isCleaner },
    { href: '/team', label: 'Team', group: 'hosting', show: (u) => !!u.isAdmin },
];

export function accountNavFor(user: { isAdmin?: boolean; isCleaner?: boolean } | null | undefined) {
    return user ? ACCOUNT_NAV.filter((item) => item.show(user)) : [];
}

export function isAccountPath(pathname: string) {
    return ACCOUNT_NAV.some((item) => pathname === item.href || (item.href !== '/listings' && pathname.startsWith(item.href + '/')))
        || /^\/listings\/[^/]+\/manage$/.test(pathname);
}
