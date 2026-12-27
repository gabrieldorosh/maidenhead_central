'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LuCreditCard } from 'react-icons/lu';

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
            <Button label={opening ? 'Opening payment page…' : label} onClick={pay} disabled={opening} icon={LuCreditCard} />
            {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
        </>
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
