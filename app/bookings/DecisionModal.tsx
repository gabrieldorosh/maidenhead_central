'use client';

import axios from 'axios';
import { useState } from 'react';
import { toast } from 'react-hot-toast';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import { AskedOn, GuestMessage, sayDone, Warning } from '../components/account/BookingDialogParts';
import Modal from '../components/modals/Modal';
import { amountPaid } from '../libs/amountPaid';
import { bookingRefund } from '../libs/cancellation';
import { errorCode, errorMessage } from '../libs/errorMessage';
import { formatPounds } from '../libs/money';
import { shake } from '../libs/shake';
import { formatDay } from './bookingFormat';

export type Decision = 'accept' | 'decline' | 'cancel';

const copy: Record<Decision, { title: string; label: string; done: string; body: string }> = {
    accept: {
        title: 'Accept request',
        label: 'Accept',
        done: 'Request accepted',
        body: 'The guest will get an email with how to pay.',
    },
    decline: {
        title: 'Decline request',
        label: 'Decline',
        done: 'Request declined',
        body: 'The guest will get an email saying you cannot accept.',
    },
    cancel: {
        title: 'Cancel booking',
        label: 'Cancel booking',
        done: 'Booking cancelled',
        body: 'The dates will be freed up and the guest will get an email. This cannot be undone.',
    },
};

interface DecisionModalProps {
    request: SafeBookingRequest;
    action: Decision;
    today: string;
    onClose: () => void;
    onDone: () => void;
}

// Accepts, declines or cancels a booking, and emails the guest
const DecisionModal: React.FC<DecisionModalProps> = ({ request, action, today, onClose, onDone }) => {
    const [message, setMessage] = useState('');
    const [cancelledBy, setCancelledBy] = useState<'guest' | 'host' | null>(null);
    const [whoMissing, setWhoMissing] = useState(false);
    const [requestedOn, setRequestedOn] = useState(today);
    const [calendarUnchecked, setCalendarUnchecked] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const { title, label, done, body } = copy[action];
    const paid = amountPaid(request);
    const asksWho = action === 'cancel' && paid > 0;
    const refund = cancelledBy === 'host' ? { percent: 100, amount: paid }
        : cancelledBy === 'guest' && requestedOn ? bookingRefund(request, requestedOn, paid)
        : null;

    const save = async () => {
        if (asksWho && !cancelledBy) {
            setWhoMissing(true);
            shake(document.getElementById('who-is-cancelling'));
            return;
        }
        setIsSaving(true);
        try {
            const { data } = await axios.patch(`/api/booking-requests/${request.id}`, {
                action,
                message: message || undefined,
                ...(cancelledBy && { cancelledBy }),
                ...(cancelledBy === 'guest' && { requestedOn }),
                ...(calendarUnchecked && { skipCalendarCheck: true }),
            });
            sayDone(done, request, { refund: data.refundAmount, emailSent: data.emailSent });
            if (data.doorCodeMayStillSend) toast.error('The door code email for today could not be stopped. Change the lockbox code.', { duration: 10000 });
            onDone();
        } catch (error) {
            if (errorCode(error) === 'calendar-unchecked') setCalendarUnchecked(true);
            else toast.error(errorMessage(error, 'Something went wrong'));
            setIsSaving(false);
        }
    };

    const rows: [string, React.ReactNode][] = [
        ['Home', request.listing.title],
        ['Check-in', formatDay(request.startDate, 'EEE d MMM yyyy')],
        ['Check-out', formatDay(request.endDate, 'EEE d MMM yyyy')],
        ['Nights', request.nights],
        ['Guests', request.guestCount],
        ['Extras', request.extras?.map((extra) => extra.name).join(', ')],
        ['Total', <span key="t" className="font-extrabold text-primary">{formatPounds(request.totalPrice)}</span>],
    ];

    return (
        <Modal
            isOpen
            onClose={onClose}
            onSubmit={save}
            title={title}
            actionLabel={isSaving ? 'Saving…' : calendarUnchecked ? 'Accept anyway' : label}
            secondaryAction={onClose}
            secondaryActionLabel="Back"
            disabled={isSaving}
            danger={action === 'cancel'}
            footer={action === 'accept' ? (
                <p className="text-center text-sm text-slate-600">Accepting will block these dates.</p>
            ) : undefined}
            body={
                <div className="flex flex-col gap-5">
                    <div>
                        <p className="text-xl font-bold text-ink">{request.guestName}</p>
                        <p className="text-slate-600">{body}</p>
                    </div>
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-2xl bg-band p-4 text-[0.95rem]">
                        {rows.filter(([, value]) => value).map(([name, value]) => (
                            <div key={name} className="contents">
                                <dt className="text-slate-600">{name}</dt>
                                <dd className="break-words text-right font-semibold text-ink">{value}</dd>
                            </div>
                        ))}
                    </dl>
                    {calendarUnchecked && (
                        <Warning role="alert">
                            We couldn&apos;t check the Airbnb calendar just now. Look on Airbnb that these dates are still free before you accept.
                        </Warning>
                    )}
                    {asksWho && (
                        <fieldset id="who-is-cancelling" className="flex flex-col gap-3">
                            <legend className="mb-1.5 text-sm font-semibold text-ink">Who is cancelling?</legend>
                            {([['guest', 'The guest asked to cancel'], ['host', 'We are cancelling']] as const).map(([value, text]) => (
                                <label key={value} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm text-ink">
                                    <input type="radio" name="cancelledBy" value={value} checked={cancelledBy === value} onChange={() => setCancelledBy(value)} disabled={isSaving} />
                                    {text}
                                </label>
                            ))}
                            {whoMissing && !cancelledBy && <p role="alert" className="text-sm font-medium text-rose-700">Choose who is cancelling, so the guest gets the right refund.</p>}
                            {cancelledBy === 'guest' && <AskedOn request={request} today={today} value={requestedOn} onChange={setRequestedOn} disabled={isSaving} />}
                            {refund && (
                                <Warning testId="refund-note">
                                    Refund to pay: <strong>{formatPounds(refund.amount)}</strong> ({refund.percent}%). The guest&apos;s email will say this.{request.refundInSumUp && ' They paid by card, so refund it in SumUp.'}
                                </Warning>
                            )}
                        </fieldset>
                    )}
                    <GuestMessage value={message} onChange={setMessage} disabled={isSaving} />
                </div>
            }
        />
    );
};

export default DecisionModal;
