'use client';

import { useState } from 'react';
import { signIn, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

interface DemoControlsProps {
    accounts: { key: string; label: string; email: string }[];
    password: string;
    isAdmin: boolean;
    signedInEmail: string | null;
}

// One-tap sign-in as each demo role, and a reset button for the demo host
export default function DemoControls({ accounts, password, isAdmin, signedInEmail }: DemoControlsProps) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);

    const signInAs = async (email: string, label: string) => {
        setBusy(true);
        if (signedInEmail) await signOut({ redirect: false });
        const result = await signIn('credentials', { email, password, redirect: false });
        setBusy(false);
        if (result?.ok) {
            toast.success(`Signed in as the demo ${label.toLowerCase()}`);
            router.refresh();
        } else {
            toast.error('Could not sign in. Try resetting the demo.');
        }
    };

    const reset = async () => {
        if (!window.confirm('Put the demo back to its sample data? Changes made in the demo are lost.')) return;
        setBusy(true);
        const response = await fetch('/api/demo/reset', { method: 'POST' });
        setBusy(false);
        if (response.ok) {
            toast.success('Demo reset');
            await signOut({ redirect: false });
            router.push('/');
            router.refresh();
        } else {
            const body = await response.json().catch(() => ({}));
            toast.error(body.error || 'Demo reset failed');
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold">Try it as:</span>
            {accounts.map((account) => {
                const current = signedInEmail?.toLowerCase() === account.email;
                return (
                    <button
                        key={account.key}
                        type="button"
                        disabled={busy || current}
                        onClick={() => signInAs(account.email, account.label)}
                        title={`${account.email} / ${password}`}
                        className="rounded-full border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold hover:bg-amber-100 disabled:opacity-60"
                    >
                        {current ? `${account.label} ✓` : account.label}
                    </button>
                );
            })}
            {isAdmin && (
                <button
                    type="button"
                    disabled={busy}
                    onClick={reset}
                    className="rounded-full border border-amber-500 bg-amber-200 px-2.5 py-1 text-xs font-semibold hover:bg-amber-300 disabled:opacity-60"
                >
                    Reset demo
                </button>
            )}
        </div>
    );
}
