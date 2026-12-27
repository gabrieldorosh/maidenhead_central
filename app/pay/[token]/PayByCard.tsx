'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LuCheck, LuCopy } from 'react-icons/lu';


interface BankDetails {
    accountName: string;
    sortCode: string;
    accountNumber: string;
}

const button = 'flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border px-4 text-[0.95rem] font-bold transition disabled:opacity-70';

/** The two ways to pay. Card opens SumUp's page; bank transfer shows the details underneath. */
export const PayOptions: React.FC<{ token: string; bank: BankDetails | null; reference: string | null; bankOpen?: boolean }> = ({ token, bank, reference, bankOpen = false }) => {
    const [showBank, setShowBank] = useState(bankOpen);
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
            <div className="flex flex-col gap-3">
                <button type="button" onClick={pay} disabled={opening} className={`${button} border-primary bg-primary text-white hover:bg-primary-deep`}>
                    {opening ? 'Opening…' : 'Pay by card'}
                    {!opening && <WalletMarks />}
                </button>
                {bank && reference && (
                    <button
                        type="button"
                        onClick={() => setShowBank(!showBank)}
                        aria-expanded={showBank}
                        aria-controls="bank-details"
                        className={`${button} border-line bg-white text-ink hover:border-primary/40 hover:bg-band`}
                    >
                        Pay by bank transfer
                    </button>
                )}
            </div>
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
            {bank && reference && showBank && <div id="bank-details" className="mt-4"><BankRows bank={bank} reference={reference} /></div>}
        </>
    );
};

// Apple's and Google's own marks, unaltered. Keep them the same height.
const WalletMarks: React.FC = () => (
    <span className="flex items-center gap-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/apple-pay.svg" alt="Apple Pay" width={37} height={24} className="h-6 w-auto" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/google-pay.svg" alt="Google Pay" width={45} height={24} className="h-6 w-auto" />
    </span>
);

export const BankRows: React.FC<{ bank: BankDetails; reference: string }> = ({ bank, reference }) => (
    <dl className="divide-y divide-line">
        <CopyRow label="Reference" value={reference} />
        <CopyRow label="Account name" value={bank.accountName} />
        <CopyRow label="Sort code" value={bank.sortCode} />
        <CopyRow label="Account number" value={bank.accountNumber} />
    </dl>
);

/** A bank detail the guest can copy into their banking app. */
const CopyRow: React.FC<{ label: string; value: string }> = ({ label, value }) => {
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
        <div className="flex items-center gap-4 text-sm">
            <dt className="shrink-0 text-slate-600">{label}</dt>
            <dd className="min-w-0 flex-1 break-words text-right font-semibold text-ink">{value}</dd>
            <button
                type="button"
                onClick={copy}
                aria-label={`Copy ${label.toLowerCase()}`}
                className="flex h-11 w-9 shrink-0 items-center justify-end text-primary"
            >
                {copied ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
                <span aria-live="polite" className="sr-only">{copied ? 'Copied' : ''}</span>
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
