'use client';

import dynamic from 'next/dynamic';
import { Suspense, useEffect, useState } from 'react';

import useLogInModal from '@/app/hooks/useLogInModal';
import useRegisterModal from '@/app/hooks/useRegisterModal';
import useRentModal from '@/app/hooks/useRentModal';
import useSearchModal from '@/app/hooks/useSearchModal';

const loadSearch = () => import('./SearchModal');
const SearchModal = dynamic(loadSearch);
const RentModal = dynamic(() => import('./RentModal'));
const LogInModal = dynamic(() => import('./LogInModal'));
const RegisterModal = dynamic(() => import('./RegisterModal'));

// True from the first time it's opened, so closing can still animate
function useOpened(isOpen: boolean) {
    const [opened, setOpened] = useState(isOpen);
    if (isOpen && !opened) setOpened(true);
    return opened;
}

// The site's popups. Their code (calendar, forms, photo upload) is only
// downloaded when one is needed, so pages load less.
const SiteModals: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
    const search = useOpened(useSearchModal((s) => s.isOpen));
    const rent = useOpened(useRentModal((s) => s.isOpen));
    const logIn = useOpened(useLogInModal((s) => s.isOpen));
    const register = useOpened(useRegisterModal((s) => s.isOpen));

    // Nearly everyone searches: fetch it once the page has settled
    useEffect(() => {
        const timer = window.setTimeout(loadSearch, 2500);
        return () => window.clearTimeout(timer);
    }, []);

    return (
        // Its own boundary, so the page behind stays put while a popup's code loads
        <Suspense fallback={null}>
            {search && <SearchModal />}
            {isAdmin && rent && <RentModal />}
            {logIn && <LogInModal />}
            {register && <RegisterModal />}
        </Suspense>
    );
};

export default SiteModals;
