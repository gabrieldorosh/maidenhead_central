'use client';

import axios from 'axios';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import { IoCheckmark } from 'react-icons/io5';

import type { SafeBookingRequest } from '@/app/actions/getBookingRequests';
import { formatPounds } from '@/app/libs/money';

const checkInStatus: Record<string, string> = {
    'not-paid': 'Sends 30 minutes before check-in, once it is paid',
    'no-door-code': 'Sends 30 minutes before check-in, once a door code is set',
    'too-early': 'Sends automatically 30 minutes before check-in',
    'stay-over': 'Stay has ended',
    'not-accepted': '',
};

const primaryButton =
    'inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60';
const quietButton =
    'inline-flex min-h-[44px] items-center px-1 text-sm font-semibold text-primary underline-offset-4 hover:underline disabled:opacity-60';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

interface BookingPaymentPanelProps {
    request: SafeBookingRequest;
}

// Payment (#53), door code (#58) and check-in email (#59) for an accepted
// booking, as steps in order. The step that needs doing next gets the one
// filled button; everything else is a quiet link.
const BookingPaymentPanel: React.FC<BookingPaymentPanelProps> = ({ request }) => {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [code, setCode] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const [codeInput, setCodeInput] = useState('');

    const paid = request.paymentStatus === 'PAID';
    const hasCode = request.hasDoorCode || !!code;
    const emailSent = !!request.checkInEmailSentAt;

    const run = async (work: () => Promise<void>) => {
        if (busy) return;
        setBusy(true);
        try {
            await work();
            router.refresh();
        } finally {
            setBusy(false);
        }
    };

    const togglePaid = () => run(async () => {
        try {
            const { data } = await axios.patch(`/api/booking-requests/${request.id}/payment`, { paid: !paid });
            toast.success(paid ? 'Marked as not paid' : 'Marked as paid');
            if (data.receiptSent) toast.success('Receipt emailed to the guest');
            if (data.receiptFailed) toast.error("Couldn't email the receipt. Mark it unpaid and paid again to retry.");
            if (data.checkInEmailSent) toast.success('Check-in email sent to the guest');
        } catch (error) {
            toast.error(errorMessage(error, 'Could not update payment'));
        }
    });

    const saveCode = (body: { generate: true } | { code: string }) => run(async () => {
        try {
            const { data } = await axios.put(`/api/booking-requests/${request.id}/door-code`, body);
            setCode(data.code);
            setEditing(false);
            setCodeInput('');
            toast.success(`Door code set to ${data.code}. Set the lockbox to match.`);
            if (data.checkInEmailSent) toast.success('Check-in email sent to the guest');
            if (data.guestHasOldCode) toast.error('The guest was already sent the old code and the new one could not be emailed. Tell them directly.', { duration: 10000 });
        } catch (error) {
            toast.error(errorMessage(error, 'Could not save the door code'));
        }
    });

    const showCode = () => run(async () => {
        try {
            const { data } = await axios.get(`/api/booking-requests/${request.id}/door-code`);
            setCode(data.code);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not load the door code'));
        }
    });

    const sendCheckIn = () => run(async () => {
        try {
            await axios.post(`/api/booking-requests/${request.id}/check-in-email`);
            toast.success('Check-in email sent');
        } catch (error) {
            toast.error(errorMessage(error, 'Could not send the check-in email'));
        }
    });

    const canSendCheckIn = request.checkInEmailBlocker === null || request.checkInEmailBlocker === 'already-sent';

    return (
        <ol className="mt-5 divide-y divide-line border-b border-line sm:border-t" aria-label="What's left to do">
            <Step
                number={1}
                done={paid}
                title="Payment"
                detail={paid ? (
                    <>
                        <span className="block">Paid {request.paidAt ? format(new Date(request.paidAt), 'd MMM') : ''}</span>
                        {request.receiptSentAt && <span className="block">Receipt sent {format(new Date(request.receiptSentAt), 'd MMM')}</span>}
                    </>
                ) : (
                    <>
                        <span className="block">Awaiting bank transfer of {formatPounds(request.totalPrice)}</span>
                        {request.paymentReference && <span className="block">Reference <span className="font-semibold text-ink">{request.paymentReference}</span></span>}
                        {request.paymentDueAt && (
                            <span className="block text-amber-800">Due by {format(new Date(request.paymentDueAt), 'd MMM')}, then cancelled automatically</span>
                        )}
                    </>
                )}
                action={paid
                    ? <button type="button" onClick={togglePaid} disabled={busy} className={quietButton}>Mark as not paid</button>
                    : <button type="button" onClick={togglePaid} disabled={busy} className={primaryButton}>Mark as paid</button>}
            />

            <Step
                number={2}
                done={hasCode}
                title="Door code"
                detail={editing ? null : hasCode ? (
                    <span className="block">
                        Code <span className="font-mono font-semibold tracking-widest text-ink">{code ?? '••••'}</span>
                        {code && <> · set the lockbox to match</>}
                    </span>
                ) : (
                    <span className="block">Not set. The guest gets it in their check-in email.</span>
                )}
                action={editing ? (
                    <form
                        className="flex w-full flex-wrap items-center gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveCode({ code: codeInput });
                        }}
                    >
                        <label htmlFor={`code-${request.id}`} className="sr-only">Lockbox code</label>
                        <input
                            id={`code-${request.id}`}
                            value={codeInput}
                            onChange={(event) => setCodeInput(event.target.value)}
                            placeholder="Lockbox code"
                            inputMode="numeric"
                            maxLength={16}
                            autoFocus
                            className="min-h-[44px] w-36 rounded-xl border border-line bg-white px-3 font-mono text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                        />
                        <button type="submit" disabled={busy || !codeInput.trim()} className={primaryButton}>Save</button>
                        <button type="button" onClick={() => setEditing(false)} className={quietButton}>Cancel</button>
                    </form>
                ) : hasCode ? (
                    <div className="flex flex-wrap gap-x-4">
                        {!code && <button type="button" onClick={showCode} disabled={busy} className={quietButton}>Show</button>}
                        <button type="button" onClick={() => saveCode({ generate: true })} disabled={busy} className={quietButton}>New code</button>
                        <button type="button" onClick={() => setEditing(true)} disabled={busy} className={quietButton}>Enter my own</button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <button
                            type="button"
                            onClick={() => saveCode({ generate: true })}
                            disabled={busy}
                            className={paid ? primaryButton : `${quietButton}`}
                        >
                            Generate code
                        </button>
                        <button type="button" onClick={() => setEditing(true)} disabled={busy} className={quietButton}>Enter my own</button>
                    </div>
                )}
            />

            <Step
                number={3}
                done={emailSent}
                title="Check-in email"
                detail={
                    <span className="block">
                        {emailSent
                            ? `Sent ${format(new Date(request.checkInEmailSentAt!), 'd MMM, HH:mm')}`
                            : request.checkInEmailBlocker === null
                                ? 'Ready to send'
                                : checkInStatus[request.checkInEmailBlocker] ?? ''}
                    </span>
                }
                action={canSendCheckIn && (
                    <button
                        type="button"
                        onClick={sendCheckIn}
                        disabled={busy}
                        className={!emailSent && paid && hasCode ? primaryButton : quietButton}
                    >
                        {emailSent ? 'Resend' : 'Send now'}
                    </button>
                )}
            />
        </ol>
    );
};

interface StepProps {
    number: number;
    done: boolean;
    title: string;
    detail: React.ReactNode;
    action?: React.ReactNode;
}

const Step: React.FC<StepProps> = ({ number, done, title, detail, action }) => (
    <li className="flex gap-3 py-4">
        <span
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-emerald-600 text-white' : 'border-2 border-line text-slate-500'}`}
            aria-hidden="true"
        >
            {done ? <IoCheckmark size={16} /> : number}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0 text-sm text-slate-600">
                <p className="text-[0.95rem] font-bold text-ink">
                    {title}
                    <span className="sr-only">{done ? ', done' : ', to do'}</span>
                </p>
                {detail}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    </li>
);

export default BookingPaymentPanel;
