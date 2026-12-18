'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import EmptyState from '../components/EmptyState';
import useLogInModal from '../hooks/useLogInModal';

const LoginClient: React.FC<{ signedIn: boolean; callbackUrl: string }> = ({ signedIn, callbackUrl }) => {
    const router = useRouter();
    const logInModal = useLogInModal();
    const { onOpen } = logInModal;

    useEffect(() => {
        if (signedIn) router.replace(callbackUrl);
        else onOpen();
    }, [signedIn, callbackUrl, router, onOpen]);

    return (
        <EmptyState
            title="Log in to see this page"
            subtitle="Log in with the email and password you signed up with."
            showLogin
        />
    );
};

export default LoginClient;
