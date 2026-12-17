import type { Metadata } from 'next';

import VerifyEmailClient from './VerifyEmailClient';

export const metadata: Metadata = {
    title: 'Confirm your email',
    robots: { index: false },
};

const MESSAGES = {
    verified: {
        title: 'Email confirmed',
        subtitle: 'Thanks! Your email is confirmed. Sign in to continue.',
    },
    expired: {
        title: 'This link has expired',
        subtitle: 'Sign in with your email and password and we will send you a new link.',
    },
    invalid: {
        title: "This link doesn't work",
        subtitle: 'It may have been used already. Try signing in; if your email still needs confirming, we will send a new link.',
    },
} as const;

export default async function VerifyEmailPage({
    searchParams,
}: {
    searchParams: Promise<{ status?: string }>;
}) {
    const { status } = await searchParams;
    const key = status === 'verified' || status === 'expired' ? status : 'invalid';

    return <VerifyEmailClient {...MESSAGES[key]} success={key === 'verified'} />;
}
