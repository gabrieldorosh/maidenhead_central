'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

import { InsideFrame } from "../Container";
import Avatar from "../Avatar";
import SlidingMark from "../SlidingMark";
import AccountNavIcon from "./AccountNavIcon";
import { accountNavFor, isAccountPath, isActiveAccountPath } from "@/app/libs/accountNav";
import { useEdgeFade } from "@/app/hooks/useEdgeFade";
import { useGlideToTab } from "@/app/hooks/useGlideToTab";
import { SafeUser } from "@/app/types";

interface AccountFrameProps {
    currentUser?: SafeUser | null;
    // Booking requests waiting for an answer, shown as a badge on Bookings
    pendingCount?: number;
    children: React.ReactNode;
}

// The signed-in area shares one frame with navigation that stays on screen
// (a sidebar on desktop, a row of tabs you can swipe on mobile), so people
// can move between pages without the menu. Hosts only see hosting pages.
const AccountFrame: React.FC<AccountFrameProps> = ({ currentUser, pendingCount = 0, children }) => {
    const pathname = usePathname() ?? '';
    // The tab just tapped is marked straight away, while its page is still on
    // its way. Once the address changes, that decides again.
    const [tapped, setTapped] = useState<{ href: string; from: string } | null>(null);
    if (tapped && tapped.from !== pathname) setTapped(null);
    const current = tapped?.from === pathname ? tapped.href : pathname;
    const tap = (href: string) => () => setTapped({ href, from: pathname });
    const tabsRef = useRef<HTMLDivElement>(null);
    const items = accountNavFor(currentUser);
    const show = !!currentUser && isAccountPath(pathname);
    useEdgeFade(tabsRef, show);

    useGlideToTab(tabsRef, current);

    if (!show) {
        return <>{children}</>;
    }

    const badge = (href: string, onPrimary = false) => href === '/bookings' && pendingCount > 0 && (
        <span
            className={`ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full px-1.5 text-xs font-bold ${onPrimary ? 'bg-white text-primary' : 'bg-gold text-ink'}`}
            aria-label={`${pendingCount} waiting for you`}
        >
            {pendingCount}
        </span>
    );

    return (
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
            {/* Mobile: swipeable tabs */}
            <nav aria-label="Your account" className="sticky top-[69px] z-20 -mx-4 border-b border-line bg-white/95 backdrop-blur sm:-mx-6 lg:hidden">
                <div ref={tabsRef} className="group/tabs relative flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6">
                    <SlidingMark className="inset-y-2 rounded-full bg-primary" />
                    {items.map((item) => {
                        const active = isActiveAccountPath(current, item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                onNavigate={tap(item.href)}
                                aria-current={active ? 'page' : undefined}
                                className="group relative flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-slate-700 transition-[color] duration-200 aria-[current=page]:bg-primary aria-[current=page]:text-white group-data-[sliding]/tabs:aria-[current=page]:bg-transparent"
                            >
                                <AccountNavIcon bold icon={item.icon} className="h-[18px] w-[18px] shrink-0 text-slate-500 transition-[color] duration-200 group-aria-[current=page]:text-white" />
                                {item.label}
                                {badge(item.href, active)}
                            </Link>
                        );
                    })}
                </div>
            </nav>

            <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] lg:gap-10">
                {/* Desktop: sidebar */}
                <aside className="hidden lg:block">
                    <nav aria-label="Your account" className="sticky top-[69px] py-8">
                        <div className="mb-6 flex items-center gap-3 px-3">
                            <Avatar large src={currentUser?.image} name={currentUser?.name} />
                            <div className="min-w-0">
                                <p className="truncate font-bold text-ink">{currentUser?.name || 'Your account'}</p>
                                <p className="truncate text-sm text-slate-600">{currentUser?.email}</p>
                            </div>
                        </div>
                        <div className="group/side relative">
                        <SlidingMark updown className="rounded-xl bg-band" />
                            <ul className="space-y-0.5">
                                {items.map((item) => (
                                    <li key={item.href}>
                                        <Link
                                            href={item.href}
                                            onNavigate={tap(item.href)}
                                            aria-current={isActiveAccountPath(current, item.href) ? 'page' : undefined}
                                            className="group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[0.95rem] font-medium text-slate-700 transition hover:bg-band hover:text-ink aria-[current=page]:bg-band aria-[current=page]:font-bold aria-[current=page]:text-primary group-data-[sliding]/side:aria-[current=page]:bg-transparent"
                                        >
                                            <AccountNavIcon icon={item.icon} className="h-5 w-5 shrink-0 text-slate-500 group-aria-[current=page]:text-primary" />
                                            {item.label}
                                            {badge(item.href)}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </nav>
                </aside>

                <div className="min-w-0 py-6 lg:py-8">
                    <InsideFrame.Provider value={true}>{children}</InsideFrame.Provider>
                </div>
            </div>
        </div>
    );
};

export default AccountFrame;
