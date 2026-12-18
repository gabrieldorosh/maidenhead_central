import type { Metadata } from 'next';

import getCurrentUser from '../actions/getCurrentUser';
import LoginClient from './LoginClient';
import { safePath } from '../libs/safePath';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

// Where signed-out visitors land when they open an account page directly
export default async function LoginPage({
    searchParams,
}: {
    searchParams: Promise<{ callbackUrl?: string }>;
}) {
    const { callbackUrl } = await searchParams;
    const currentUser = await getCurrentUser();
    return <LoginClient signedIn={!!currentUser} callbackUrl={safePath(callbackUrl)} />;
}
