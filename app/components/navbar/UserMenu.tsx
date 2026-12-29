'use client';

import { signOut } from "next-auth/react";
import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AiOutlineMenu } from "react-icons/ai";
import { PiChatCircle, PiPlus, PiQuestion, PiSignIn, PiSignOut, PiUserPlus, PiUsersThree } from "react-icons/pi";

import Avatar from "../Avatar";
import AccountNavIcon from "../account/AccountNavIcon";
import useRegisterModal from "@/app/hooks/useRegisterModal";
import useLogInModal from "@/app/hooks/useLogInModal";
import useRentModal from "@/app/hooks/useRentModal";
import { accountNavFor } from "@/app/libs/accountNav";
import { initOriginMenu } from "@/app/libs/originMenu";
import { SafeUser } from "@/app/types";

import "./originMenu.css";

interface UserMenuProps {
    currentUser?: SafeUser | null;
    pendingCount?: number;
}

const itemClass = "oam__item min-h-[44px] px-3 py-2.5 text-[0.95rem] font-medium text-ink";
const iconClass = "h-[18px] w-[18px] shrink-0 text-slate-500";

// Pages for guests, signed in or not. Hosts and cleaners only get their own pages.
const guestLinks = [
    { href: '/about', label: 'About us', icon: PiUsersThree },
    { href: '/faq', label: 'FAQs', icon: PiQuestion },
    { href: '/contact', label: 'Contact us', icon: PiChatCircle },
];

// Account menu that springs open from its button (ui-patterns C04).
const UserMenu: React.FC<UserMenuProps> = ({ currentUser, pendingCount = 0 }) => {
    const router = useRouter();
    const pathname = usePathname();
    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();
    const rentModal = useRentModal();

    const triggerRef = useRef<HTMLButtonElement>(null);
    const menuApi = useRef<{ close: () => void; destroy: () => void } | null>(null);
    const signedIn = !!currentUser;

    useEffect(() => {
        if (!triggerRef.current) return;
        menuApi.current = initOriginMenu(triggerRef.current);
        return () => menuApi.current?.destroy();
    }, [signedIn]);

    useEffect(() => {
        menuApi.current?.close();
    }, [pathname]);

    const go = useCallback((path: string) => router.push(path), [router]);
    const nav = accountNavFor(currentUser);
    const guestItems = currentUser?.isAdmin || currentUser?.isCleaner ? null : guestLinks.map(({ href, label, icon: Icon }) => (
        <li key={href}><Link href={href} className={`${itemClass} !flex items-center gap-3`}><Icon aria-hidden="true" className={iconClass} />{label}</Link></li>
    ));

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                aria-label="Open menu"
                title={currentUser?.name ? `Menu for ${currentUser.name}` : "Menu"}
                aria-controls="user-menu"
                className="
                    oam__trigger
                    col-start-3
                    justify-self-end
                    flex
                    min-h-[44px]
                    items-center
                    gap-2.5
                    rounded-xl
                    border
                    border-line
                    bg-white
                    py-1.5
                    pl-3
                    pr-1.5
                    text-sm
                    font-semibold
                    text-ink
                    transition
                    hover:border-primary/40
                    aria-expanded:border-primary/50
                    aria-expanded:bg-band
                "
            >
                <AiOutlineMenu aria-hidden="true" />
                <Avatar src={currentUser?.image} name={currentUser?.name} />
            </button>

            <div className="oam__menu min-w-[230px] text-sm" id="user-menu" hidden>
                <ul>
                    {signedIn ? (
                        <>
                            {nav.map((item) => (
                                <li key={item.href}>
                                    <button type="button" className={`${itemClass} !flex items-center gap-3`} onClick={() => go(item.href)}>
                                        <AccountNavIcon icon={item.icon} className={iconClass} />
                                        {item.label}
                                        {item.href === '/bookings' && pendingCount > 0 && (
                                            <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-gold px-1.5 text-xs font-bold text-ink" aria-label={`${pendingCount} waiting for you`}>
                                                {pendingCount}
                                            </span>
                                        )}
                                    </button>
                                </li>
                            ))}
                            {guestItems}
                            {currentUser?.isAdmin && (
                                <li><button type="button" className={`${itemClass} !flex items-center gap-3 !text-primary`} onClick={rentModal.onOpen}><PiPlus aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />Add a property</button></li>
                            )}
                            <li className="mt-1 border-t border-line pt-1"><button type="button" className={`${itemClass} !flex items-center gap-3`} onClick={() => signOut()}><PiSignOut aria-hidden="true" className={iconClass} />Log out</button></li>
                        </>
                    ) : (
                        <>
                            {guestItems}
                            <li className="mt-1 border-t border-line pt-1"><button type="button" className={`${itemClass} !flex items-center gap-3`} onClick={logInModal.onOpen}><PiSignIn aria-hidden="true" className={iconClass} />Log in</button></li>
                            <li><button type="button" className={`${itemClass} !flex items-center gap-3`} onClick={registerModal.onOpen}><PiUserPlus aria-hidden="true" className={iconClass} />Sign up</button></li>
                        </>
                    )}
                </ul>
            </div>
        </>
    );
}

export default UserMenu;
