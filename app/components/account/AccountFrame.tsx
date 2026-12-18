'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { InsideFrame } from "../Container";
import Avatar from "../Avatar";
import { accountNavFor, isAccountPath } from "@/app/libs/accountNav";
import { SafeUser } from "@/app/types";

interface AccountFrameProps {
    currentUser?: SafeUser | null;
    children: React.ReactNode;
}

// The signed-in area: trips, saved homes and the host pages share one frame
// with navigation that stays on screen (a sidebar on desktop, a row of tabs
// you can swipe on mobile), so people can move between them without the menu.
const AccountFrame: React.FC<AccountFrameProps> = ({ currentUser, children }) => {
    const pathname = usePathname() ?? '';
    const tabsRef = useRef<HTMLDivElement>(null);
    const items = accountNavFor(currentUser);
    const show = !!currentUser && isAccountPath(pathname);

    const isActive = (href: string) =>
        pathname === href || (href === '/listings' ? /^\/listings\/[^/]+\/manage$/.test(pathname) : pathname.startsWith(href + '/'));

    // Keep the current tab in view on mobile
    useEffect(() => {
        tabsRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, [pathname]);

    if (!show) {
        return <>{children}</>;
    }

    const stays = items.filter((item) => item.group === 'stays');
    const hosting = items.filter((item) => item.group === 'hosting');
    const link = (href: string, label: string) => (
        <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? 'page' : undefined}
            className="flex min-h-[44px] items-center rounded-xl px-3 text-[0.95rem] font-medium text-slate-700 transition hover:bg-band hover:text-ink aria-[current=page]:bg-band aria-[current=page]:font-bold aria-[current=page]:text-primary"
        >
            {label}
        </Link>
    );

    return (
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10">
            {/* Mobile: swipeable tabs */}
            <nav aria-label="Your account" className="sticky top-[69px] z-20 -mx-4 border-b border-line bg-white/95 backdrop-blur sm:-mx-6 lg:hidden">
                <div ref={tabsRef} className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6">
                    {items.map((item) => (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive(item.href) ? 'page' : undefined}
                            className="flex min-h-[40px] shrink-0 items-center rounded-full px-4 text-sm font-semibold text-slate-700 aria-[current=page]:bg-primary aria-[current=page]:text-white"
                        >
                            {item.label}
                        </Link>
                    ))}
                </div>
            </nav>

            <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
                {/* Desktop: sidebar */}
                <aside className="hidden lg:block">
                    <nav aria-label="Your account" className="sticky top-[93px] py-8">
                        <div className="mb-5 flex items-center gap-3 px-3">
                            <Avatar large src={currentUser?.image} name={currentUser?.name} />
                            <div className="min-w-0">
                                <p className="truncate font-bold text-ink">{currentUser?.name || 'Your account'}</p>
                                <p className="truncate text-sm text-slate-600">{currentUser?.email}</p>
                            </div>
                        </div>
                        <p className="px-3 pb-1 text-sm font-semibold text-slate-500">Your stays</p>
                        {stays.map((item) => link(item.href, item.label))}
                        {hosting.length > 0 && (
                            <>
                                <p className="mt-5 px-3 pb-1 text-sm font-semibold text-slate-500">Hosting</p>
                                {hosting.map((item) => link(item.href, item.label))}
                            </>
                        )}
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
