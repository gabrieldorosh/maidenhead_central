'use client';

import { signOut } from "next-auth/react";
import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AiOutlineMenu } from "react-icons/ai";

import Avatar from "../Avatar";
import useRegisterModal from "@/app/hooks/useRegisterModal";
import useLogInModal from "@/app/hooks/useLogInModal";
import useRentModal from "@/app/hooks/useRentModal";
import { accountNavFor } from "@/app/libs/accountNav";
import { initOriginMenu } from "@/app/libs/originMenu";
import { SafeUser } from "@/app/types";

import "./originMenu.css";

interface UserMenuProps {
    currentUser?: SafeUser | null;
}

const itemClass = "oam__item min-h-[44px] px-3 py-2.5 text-[0.95rem] font-medium text-ink";

// Account menu that springs open from its button (ui-patterns C04).
const UserMenu: React.FC<UserMenuProps> = ({ currentUser }) => {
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
    const stays = nav.filter((item) => item.group === 'stays');
    const hosting = nav.filter((item) => item.group === 'hosting');
    const firstName = currentUser?.name?.split(' ')[0];

    return (
        <>
            <button
                ref={triggerRef}
                type="button"
                aria-label="Open menu"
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
                <span className="hidden sm:inline">{firstName || 'Menu'}</span>
                <Avatar src={currentUser?.image} name={currentUser?.name} />
            </button>

            <div className="oam__menu min-w-[230px] text-sm" id="user-menu" hidden>
                <ul>
                    {signedIn ? (
                        <>
                            {stays.map((item) => (
                                <li key={item.href}><button type="button" className={itemClass} onClick={() => go(item.href)}>{item.label}</button></li>
                            ))}
                            {hosting.length > 0 && <li role="separator" className="my-1 h-px bg-line" />}
                            {hosting.map((item) => (
                                <li key={item.href}><button type="button" className={itemClass} onClick={() => go(item.href)}>{item.label}</button></li>
                            ))}
                            {currentUser?.isAdmin && (
                                <li><button type="button" className={`${itemClass} text-primary`} onClick={rentModal.onOpen}>Add a property</button></li>
                            )}
                            <li role="separator" className="my-1 h-px bg-line" />
                            <li><button type="button" className={itemClass} onClick={() => signOut()}>Log out</button></li>
                        </>
                    ) : (
                        <>
                            <li><button type="button" className={itemClass} onClick={logInModal.onOpen}>Log in</button></li>
                            <li><button type="button" className={itemClass} onClick={registerModal.onOpen}>Sign up</button></li>
                        </>
                    )}
                </ul>
            </div>
        </>
    );
}

export default UserMenu;
