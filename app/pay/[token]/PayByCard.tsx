'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LuCheck, LuCopy } from 'react-icons/lu';

import Button from '@/app/components/Button';

export const PayByCardButton: React.FC<{ token: string; label: string }> = ({ token, label }) => {
    const router = useRouter();
    const [opening, setOpening] = useState(false);
    const [error, setError] = useState('');

    // Coming back with the browser's back button can restore this page as it was left
    useEffect(() => {
        const reset = (event: PageTransitionEvent) => {
            if (event.persisted) {
                setOpening(false);
                router.refresh();
            }
        };
        window.addEventListener('pageshow', reset);
        return () => window.removeEventListener('pageshow', reset);
    }, [router]);

    const pay = async () => {
        setOpening(true);
        setError('');
        try {
            const { data } = await axios.post(`/api/pay/${token}/checkout`);
            window.location.assign(data.url);
        } catch (caught) {
            setError((axios.isAxiosError(caught) && caught.response?.data?.error) || "We couldn't open the card payment page. Please try again.");
            setOpening(false);
            router.refresh(); // it may turn out to be paid already
        }
    };

    return (
        <>
            <Button label={opening ? 'Opening payment page…' : label} onClick={pay} disabled={opening} />
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
        </>
    );
};

/** A bank detail the guest can copy into their banking app. */
export const CopyRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Not allowed to copy: the value is there to select by hand
        }
    };

    return (
        <div className="flex items-center justify-between gap-4 py-2">
            <div className="min-w-0">
                <dt className="text-sm text-slate-600">{label}</dt>
                <dd className="break-words font-semibold text-ink">{value}</dd>
            </div>
            <button
                type="button"
                onClick={copy}
                aria-label={`Copy ${label.toLowerCase()}`}
                className="flex min-h-[44px] shrink-0 items-center gap-1.5 text-sm font-semibold text-primary"
            >
                {copied ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
                <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
        </div>
    );
};

const CHECK_EVERY = 4000;
const CHECKS = 10;

/** After paying, looks again every few seconds until the payment is confirmed. */
export const CheckingPayment: React.FC = () => {
    const router = useRouter();
    const [checks, setChecks] = useState(0);
    const stopped = checks >= CHECKS;

    useEffect(() => {
        if (stopped) return;
        const timer = setTimeout(() => {
            router.refresh();
            setChecks((n) => n + 1);
        }, CHECK_EVERY);
        return () => clearTimeout(timer);
    }, [checks, stopped, router]);

    return (
        <p role="status" className="mt-6 rounded-xl border border-line bg-band p-4 text-slate-700">
            {stopped
                ? "We haven't had confirmation of a card payment yet. If you paid, don't pay again: we'll email your receipt as soon as it's confirmed."
                : 'Checking your payment…'}
        </p>
    );
};
