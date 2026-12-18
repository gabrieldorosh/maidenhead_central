import Link from 'next/link';

import { DEMO_ACCOUNTS, DEMO_PASSWORD, isDemoMode } from '@/app/libs/demo';
import { isDemoDatabaseEmpty, resetDemoData } from '@/app/libs/demoSeed';
import prisma from '@/app/libs/prismadb';

import DemoControls from './DemoControls';

let firstFill: Promise<unknown> | null = null;

// Fills a brand new demo database on the first visit, so there is always
// something to try and a host account to sign in with
async function fillIfEmpty() {
    try {
        if (!(await isDemoDatabaseEmpty(prisma))) return;
        firstFill ??= resetDemoData(prisma).finally(() => { firstFill = null; });
        await firstFill;
    } catch (error) {
        console.error('Could not fill the demo database:', error);
    }
}

interface DemoBannerProps {
    isAdmin: boolean;
    signedInEmail?: string | null;
}

// Shown on every page of the demo site (#88), never on the live site
export default async function DemoBanner({ isAdmin, signedInEmail }: DemoBannerProps) {
    if (!isDemoMode()) return null;

    await fillIfEmpty();

    return (
        <div role="region" aria-label="Demo site" className="border-b border-amber-300 bg-amber-50 text-amber-950">
            <div className="mx-auto flex max-w-[2520px] flex-col gap-2 px-4 py-2.5 text-sm sm:px-6 md:flex-row md:items-center md:justify-between xl:px-20">
                <p>
                    <span className="mr-2 rounded bg-amber-400 px-1.5 py-0.5 text-xs font-extrabold uppercase tracking-wide text-amber-950">Demo</span>
                    Sample homes and bookings. Nothing here is real and no emails are sent: they appear in the{' '}
                    <Link href="/demo/emails" prefetch={false} className="font-semibold underline">demo inbox</Link>.
                    {' '}Resets every night.
                </p>
                <DemoControls
                    accounts={DEMO_ACCOUNTS.map(({ key, label, email }) => ({ key, label, email }))}
                    password={DEMO_PASSWORD}
                    isAdmin={isAdmin}
                    signedInEmail={signedInEmail ?? null}
                />
            </div>
        </div>
    );
}
