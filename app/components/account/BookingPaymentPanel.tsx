'use client';

import axios from 'axios';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';

import type { SafeBookingRequest } from '@/app/actions/getBookingRequests';
import CopyTick from '@/app/components/CopyTick';
import { sayDoorCodeMayStillSend } from '@/app/components/account/BookingDialogParts';
import { useCopied } from '@/app/hooks/useCopied';
import { amountDue } from '@/app/libs/amountPaid';
import { errorMessage } from '@/app/libs/errorMessage';
import { formatPounds } from '@/app/libs/money';

const checkInStatus: Record<string, string> = {
    'not-paid': 'Sends 30 minutes before check-in, once paid',
    'no-door-code': 'Sends 30 minutes before check-in, once there is a door code',
    'too-early': 'Sends automatically 30 minutes before check-in',
    'stay-over': 'Stay has ended',
    'not-accepted': '',
};

const link = 'text-sm font-semibold text-primary underline-offset-4 hover:underline disabled:opacity-60';

export type DetailRow = { label: string; value: React.ReactNode; note?: string; action?: React.ReactNode };

// A booking's facts, one per line, with any action under its own row
export const DetailList: React.FC<{ rows: DetailRow[] }> = ({ rows }) => (
    <dl className="divide-y divide-line text-sm">
        {rows.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-slate-600">{row.label}</dt>
                <dd className="min-w-0 break-words text-right font-semibold text-ink">
                    {row.value}
                    {row.note && <span className="block font-normal text-slate-600">{row.note}</span>}
                    {row.action && <div className="mt-1">{row.action}</div>}
                </dd>
            </div>
        ))}
    </dl>
);

interface BookingPaymentPanelProps {
    request: SafeBookingRequest;
    // Booking details shown above payment, in the same list
    details?: DetailRow[];
    onCancel?: () => void;
}

// An accepted booking: its details, payment (#53), door code (#58) and
// check-in email (#59) as plain rows, then one button for whatever needs
// doing next. Less common changes are small links on their row.
const BookingPaymentPanel: React.FC<BookingPaymentPanelProps> = ({ request, details = [], onCancel }) => {
    const router = useRouter();
    const [busy, setBusy] = useState(false);
    const [code, setCode] = useState<string | null>(null);
    const [editing, setEditing] = useState(false);
    const [codeInput, setCodeInput] = useState('');

    const paid = request.paymentStatus === 'PAID';
    const hasCode = request.hasDoorCode || !!code;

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
            if (data.doorCodeMayStillSend) sayDoorCodeMayStillSend();
            if (data.receiptSent) toast.success('Receipt emailed to the guest');
            if (data.receiptFailed) toast.error("Couldn't email the receipt. Mark it unpaid and paid again to retry.");
            if (data.checkInEmailSent) toast.success('Check-in email sent to the guest');
        } catch (error) {
            toast.error(errorMessage(error, 'Could not update payment'));
        }
    });

    const { copied, copy } = useCopied();
    const copyPayLink = async () => {
        if (!await copy(request.payLink!)) toast.error('Could not copy the link');
    };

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

    const textNote = request.checkInTextStatus === 'FAILED' ? 'Text may not have arrived'
        : request.checkInTextStatus === 'DELIVERED' ? 'Text delivered'
        : request.checkInTextSentAt ? 'Text sent'
        : request.emailOnly ? 'No text: not a UK mobile number'
        : undefined;

    const rows: DetailRow[] = [
        ...details,
        {
            label: 'Payment',
            value: paid ? (
                <>
                    <span className="block">Paid {request.paidByCard ? 'by card ' : ''}{request.paidAt ? format(new Date(request.paidAt), 'd MMM') : ''}</span>
                    {request.cardTransactionCode && <span className="block font-normal text-slate-600">SumUp {request.cardTransactionCode}</span>}
                    {request.receiptSentAt && <span className="block font-normal text-slate-600">Receipt sent {format(new Date(request.receiptSentAt), 'd MMM')}</span>}
                </>
            ) : (
                <>
                    <span className="block">{request.paidBefore ? 'Part paid' : request.payLink ? 'Not paid yet' : 'Awaiting bank transfer'}</span>
                    {!!request.paidBefore && <span className="block font-normal text-slate-600">{formatPounds(request.paidBefore)} paid, {formatPounds(amountDue(request))} left</span>}
                    {request.paymentReference && <span className="block font-normal text-slate-600">Ref {request.paymentReference}</span>}
                    {request.paymentDueAt && <span className="block font-normal text-amber-800">{request.paymentOverdue ? 'Overdue since' : 'Due by'} {format(new Date(request.paymentDueAt), 'd MMM')}</span>}
                </>
            ),
            action: paid
                ? !request.paidByCard && <button type="button" onClick={togglePaid} disabled={busy} className={link}>Mark as not paid</button>
                : request.payLink && <button type="button" onClick={copyPayLink} className={`${link} inline-flex items-center gap-1.5`}>Copy payment link<CopyTick copied={copied} /></button>,
        },
        {
            label: 'Door code',
            value: editing ? (
                <form
                    className="flex justify-end gap-2"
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
                        placeholder="Code"
                        inputMode="numeric"
                        maxLength={16}
                        autoFocus
                        className="min-h-[40px] w-28 rounded-lg border border-field bg-white px-3 text-right font-mono text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                    />
                    <button type="submit" disabled={busy || !codeInput.trim()} className="press min-h-[40px] rounded-lg bg-primary px-3 text-sm font-bold text-white transition disabled:opacity-60">Save</button>
                </form>
            ) : hasCode ? (
                code
                    ? <span className="font-mono tracking-widest">{code}</span>
                    : <>
                        {request.usesLastDoorCode && <span className="block font-normal text-slate-600">Same as the last guest</span>}
                        <button type="button" onClick={showCode} disabled={busy} className={link}>Show code</button>
                    </>
            ) : 'Not set',
            action: editing ? (
                <span className="flex justify-end gap-4">
                    <button type="button" onClick={() => saveCode({ generate: true })} disabled={busy} className={link}>Random code</button>
                    <button type="button" onClick={() => setEditing(false)} className={link}>Cancel</button>
                </span>
            ) : (
                <button type="button" onClick={() => setEditing(true)} disabled={busy} className={link}>{hasCode ? 'Change' : 'Enter my own'}</button>
            ),
        },
        {
            label: 'Check-in email',
            value: request.checkInEmailSentAt
                ? `Sent ${format(new Date(request.checkInEmailSentAt), 'd MMM, HH:mm')}`
                : request.checkInEmailScheduledFor
                    ? `Scheduled for ${format(new Date(request.checkInEmailScheduledFor), 'd MMM, HH:mm')}`
                : request.checkInEmailBlocker === null
                    ? 'Ready to send'
                    : <span className="font-normal text-slate-600">{checkInStatus[request.checkInEmailBlocker] ?? ''}</span>,
            note: textNote,
            action: canSendCheckIn && (
                <button type="button" onClick={sendCheckIn} disabled={busy} className={link}>
                    {request.checkInEmailSentAt ? 'Resend' : 'Send now'}
                </button>
            ),
        },
    ];

    // The one thing to do next, if anything
    const next = !paid
        ? { label: `Mark as paid`, note: request.payLink ? 'if it arrives by bank transfer' : `when ${formatPounds(amountDue(request))} arrives`, onClick: togglePaid }
        : !hasCode && !editing
            ? { label: 'Generate door code', note: 'the guest gets it 30 minutes before check-in', onClick: () => saveCode({ generate: true }) }
            : null;

    return (
        <div>
            <DetailList rows={rows} />

            {(next || onCancel) && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {next ? (
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                            <button
                                type="button"
                                onClick={next.onClick}
                                disabled={busy}
                                className="press min-h-[48px] rounded-xl bg-primary px-6 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60"
                            >
                                {next.label}
                            </button>
                            <span className="text-center text-sm text-slate-600 sm:text-left">{next.note}</span>
                        </div>
                    ) : <span />}
                    {onCancel && (
                        <button type="button" onClick={onCancel} className="min-h-[44px] text-sm font-semibold text-red-700 underline-offset-4 hover:underline">
                            Cancel booking
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};

export default BookingPaymentPanel;
