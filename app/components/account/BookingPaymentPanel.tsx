'use client';

import axios from 'axios';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';

import type { SafeBookingRequest } from '@/app/actions/getBookingRequests';

const checkInStatus: Record<string, string> = {
    'not-paid': 'Sends 30 minutes before check-in once you mark it paid',
    'no-door-code': 'Sends 30 minutes before check-in once a door code is set',
    'too-early': 'Sends automatically 30 minutes before check-in',
    'stay-over': 'Stay has ended',
    'not-accepted': '',
};

const buttonClass =
    'min-h-[40px] px-3 rounded-xl border border-line bg-white text-sm font-semibold text-ink hover:bg-band hover:border-primary/40 transition disabled:opacity-60 disabled:cursor-not-allowed';

const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

interface BookingPaymentPanelProps {
    request: SafeBookingRequest;
}

// Payment (#53), door code (#58) and check-in email (#59) for an accepted booking
const BookingPaymentPanel: React.FC<BookingPaymentPanelProps> = ({ request }) => {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [code, setCode] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const [codeInput, setCodeInput] = useState('');

    const paid = request.paymentStatus === 'PAID';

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
        <div className="mt-4 grid gap-3 rounded-2xl bg-band p-4 text-sm sm:grid-cols-3">
            <div>
                <div className="text-slate-600">Payment</div>
                <div className="font-semibold text-ink">
                    {paid
                        ? `Paid${request.paidAt ? ` ${format(new Date(request.paidAt), 'd MMM')}` : ''}`
                        : 'Awaiting bank transfer'}
                </div>
                {!paid && request.paymentDueAt && (
                    <div className="text-amber-800">
                        Due by {format(new Date(request.paymentDueAt), 'd MMM')}, then cancelled automatically
                    </div>
                )}
                {request.paymentReference && (
                    <div className="text-slate-600">Ref <span className="font-mono">{request.paymentReference}</span></div>
                )}
                {paid && request.receiptSentAt && (
                    <div className="text-slate-600">Receipt sent {format(new Date(request.receiptSentAt), 'd MMM')}</div>
                )}
                <button onClick={togglePaid} disabled={busy} className={`${buttonClass} mt-2`}>
                    {paid ? 'Mark as not paid' : 'Mark as paid'}
                </button>
            </div>

            <div>
                <div className="text-slate-600">Door code</div>
                {request.hasDoorCode || code ? (
                    <div className="font-medium font-mono tracking-widest">{code ?? '••••'}</div>
                ) : (
                    <div className="font-medium text-amber-800">Not set</div>
                )}
                {editing ? (
                    <form
                        className="mt-2 flex gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            saveCode({ code: codeInput });
                        }}
                    >
                        <input
                            value={codeInput}
                            onChange={(event) => setCodeInput(event.target.value)}
                            placeholder="Lockbox code"
                            maxLength={16}
                            autoFocus
                            className="w-28 min-h-[40px] rounded-xl border border-line bg-white px-3 font-mono outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                        />
                        <button type="submit" disabled={busy || !codeInput.trim()} className={buttonClass}>Save</button>
                    </form>
                ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                        {request.hasDoorCode && !code && (
                            <button onClick={showCode} disabled={busy} className={buttonClass}>Show</button>
                        )}
                        <button onClick={() => saveCode({ generate: true })} disabled={busy} className={buttonClass}>
                            {request.hasDoorCode || code ? 'New code' : 'Generate'}
                        </button>
                        <button onClick={() => setEditing(true)} disabled={busy} className={buttonClass}>
                            Enter my code
                        </button>
                    </div>
                )}
            </div>

            <div>
                <div className="text-slate-600">Check-in email</div>
                <div className="font-semibold text-ink">
                    {request.checkInEmailSentAt
                        ? `Sent ${format(new Date(request.checkInEmailSentAt), 'd MMM, HH:mm')}`
                        : request.checkInEmailBlocker === null
                            ? 'Ready to send'
                            : checkInStatus[request.checkInEmailBlocker] ?? ''}
                </div>
                {canSendCheckIn && (
                    <button onClick={sendCheckIn} disabled={busy} className={`${buttonClass} mt-2`}>
                        {request.checkInEmailSentAt ? 'Resend' : 'Send now'}
                    </button>
                )}
            </div>
        </div>
    );
};

export default BookingPaymentPanel;
