'use client';

import { AiOutlineMenu } from "react-icons/ai";
import Avatar from "../Avatar";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";

import MenuItem from "./MenuItem";

import useRegisterModal from "@/app/hooks/useRegisterModal";
import useLogInModal from "@/app/hooks/useLogInModal";
import useRentModal from "@/app/hooks/useRentModal";
import { SafeUser } from "@/app/types";
import { usePathname, useRouter } from "next/navigation";

interface UserMenuProps {
    currentUser?: SafeUser | null;
}

const UserMenu: React.FC<UserMenuProps> = ({
    currentUser,
}) => {
    const router = useRouter();
    const pathname = usePathname();
    const registerModal = useRegisterModal();
    const logInModal = useLogInModal();
    const rentModal = useRentModal();

    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const toggleOpen = useCallback(() => {
        setIsOpen((value) => !value);
    }, []);

    const handleRouteNavigation = useCallback((path: string) => {
        setIsOpen(false);
        router.push(path);
    }, [router]);

    const handleOpenRent = useCallback(() => {
        setIsOpen(false);
        rentModal.onOpen();
    }, [rentModal]);

    const handleOpenLogin = useCallback(() => {
        setIsOpen(false);
        logInModal.onOpen();
    }, [logInModal]);

    const handleOpenRegister = useCallback(() => {
        setIsOpen(false);
        registerModal.onOpen();
    }, [registerModal]);

    const handleSignOut = useCallback(() => {
        setIsOpen(false);
        signOut();
    }, []);

    useEffect(() => {
        setIsOpen(false);
    }, [pathname]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (!menuRef.current?.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        // Escape closes the menu (keyboard users, #33)
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    return (
        <div ref={menuRef} className="relative">
            <div
                className="
                    flex
                    flex-row
                    items-center
                "
            >
                <button
                    type="button"
                    onClick={toggleOpen}
                    aria-label="Open menu"
                    aria-expanded={isOpen}
                    className="
                        p-3
                        md:py-2
                        md:px-3
                        border
                        border-[#d9cdb9]
                        bg-white/90
                        flex
                        flex-row
                        items-center
                        gap-3
                        rounded-full
                        cursor-pointer
                        hover:shadow-[0_12px_26px_-18px_rgba(19,38,48,0.75)]
                        transition-all
                    "                       
                >
                    <AiOutlineMenu className="text-slate-700" />
                    <div className="hidden md:block">
                        <Avatar src={currentUser?.image} />
                    </div>
                </button>
            </div>
        
        {isOpen && (
            <div
                className="
                    absolute
                    rounded-2xl
                    shadow-[0_22px_40px_-30px_rgba(17,36,46,0.85)]
                    w-[72vw]
                    md:w-64
                    border
                    border-[#ded2bf]
                    bg-[#fffdf9]
                    overflow-hidden
                    right-0
                    top-12
                    text-sm
                "
            >
                {/* User menu */}
                <div className="flex flex-col cursor-pointer">
                    {currentUser ? (
                    <>
                        {/* Shows which account is signed in (admin access is matched by email) */}
                        <div className="px-4 py-3 text-xs text-slate-500 cursor-default">
                            Signed in as
                            <span className="block truncate text-sm font-medium text-slate-800">
                                {currentUser.email}
                            </span>
                        </div>
                        <hr />
                        <MenuItem 
                            onClick={() => handleRouteNavigation("/trips")}
                            label="My trips"
                        />
                        <MenuItem 
                            onClick={() => handleRouteNavigation("/favourites")}
                            label="My favourites"
                        />
                        <hr />
                        <MenuItem 
                            onClick={() => handleRouteNavigation("/requests")}
                            label="Booking requests"
                        />
                        <MenuItem 
                            onClick={() => handleRouteNavigation("/reservations")}
                            label="My reservations"
                        />
                        {(currentUser.isAdmin || currentUser.isCleaner) && (
                            <MenuItem 
                                onClick={() => handleRouteNavigation("/cleaning")}
                                label="Cleaning schedule"
                            />
                        )}
                        {currentUser.isAdmin && (
                        <>
                            <MenuItem 
                                onClick={() => handleRouteNavigation("/listings")}
                                label="Manage listings"
                            />
                            <MenuItem 
                                onClick={() => handleRouteNavigation("/team")}
                                label="Team"
                            />
                            <MenuItem 
                                onClick={handleOpenRent}
                                label="Add a property"
                            />
                        </>
                        )}
                        <hr />
                        <MenuItem 
                            onClick={handleSignOut}
                            label="Log out"
                        />
                    </>
                        ) : (
                    <>
                        <MenuItem 
                            onClick={handleOpenLogin}
                            label="Log in"
                        />
                        <MenuItem 
                            onClick={handleOpenRegister}
                            label="Sign up"
                        />
                    </>
                    )}
                </div>
            </div>
            )}
        </div>
    );
}

export default UserMenu;