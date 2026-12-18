'use client';

import { formatPounds } from '@/app/libs/money';
import { guestCancellationRefund } from '@/app/libs/cancellation';
import axios from 'axios';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import { toCalendarDay } from '@/app/libs/stayDates';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import Modal from '../components/modals/Modal';
import BookingPaymentPanel from './BookingPaymentPanel';

type Status = SafeBookingRequest['status'];
type Action = 'accept' | 'decline' | 'cancel';

const tabs: { status: Status; label: string }[] = [
    { status: 'PENDING', label: 'Pending' },
    { status: 'ACCEPTED', label: 'Accepted' },
    { status: 'DECLINED', label: 'Declined' },
    { status: 'CANCELLED', label: 'Cancelled' },
];

const statusStyles: Record<Status, string> = {
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    ACCEPTED: 'bg-band text-primary border-[#d5e2f7]',
    DECLINED: 'bg-slate-100 text-slate-700 border-slate-200',
    CANCELLED: 'bg-red-50 text-red-800 border-red-200',
};

const statusLabels: Record<Status, string> = {
    PENDING: 'Waiting for you',
    ACCEPTED: 'Accepted',
    DECLINED: 'Declined',
    CANCELLED: 'Cancelled',
};

const actionCopy: Record<Action, { title: string; label: string; done: string; body: string }> = {
    accept: {
        title: 'Accept request',
        label: 'Accept and block dates',
        done: 'Request accepted',
        body: 'The dates will be blocked on the calendar and the guest will get an email.',
    },
    decline: {
        title: 'Decline request',
        label: 'Decline request',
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

const formatDate = (iso: string) => format(new Date(iso), 'EEE d MMM yyyy');
// Stay dates: the calendar day, whatever the browser's time zone
const formatStayDate = (iso: string) => format(toCalendarDay(iso), 'EEE d MMM yyyy');

interface RequestsClientProps {
    requests: SafeBookingRequest[];
}

const RequestsClient: React.FC<RequestsClientProps> = ({ requests }) => {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<Status>('PENDING');
    const [pending, setPending] = useState<{ request: SafeBookingRequest; action: Action } | null>(null);
    const [hostMessage, setHostMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const counts = useMemo(() => {
        const result: Record<Status, number> = { PENDING: 0, ACCEPTED: 0, DECLINED: 0, CANCELLED: 0 };
        requests.forEach((request) => { result[request.status] += 1; });
        return result;
    }, [requests]);

    const visible = useMemo(
        () => requests.filter((request) => request.status === activeTab),
        [requests, activeTab]
    );

    const openAction = useCallback((request: SafeBookingRequest, action: Action) => {
        setHostMessage('');
        setPending({ request, action });
    }, []);

    const closeAction = useCallback(() => {
        if (!isLoading) setPending(null);
    }, [isLoading]);

    const confirmAction = useCallback(async () => {
        if (!pending) return;
        setIsLoading(true);
        try {
            const { data } = await axios.patch(`/api/booking-requests/${pending.request.id}`, {
                action: pending.action,
                message: hostMessage || undefined,
            });
            toast.success(actionCopy[pending.action].done);
            if (!data.emailSent) {
                toast.error('The guest email could not be sent. Please contact the guest directly.');
            }
            setPending(null);
            router.refresh();
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Something went wrong');
        } finally {
            setIsLoading(false);
        }
    }, [pending, hostMessage, router]);

    // Everything needed to decide, so the host doesn't have to close the dialog to check
    const modalBody = pending && (() => {
        const r = pending.request;
        const rows: [string, React.ReactNode][] = [
            ['Home', r.listing.title],
            ['Check-in', formatStayDate(r.startDate)],
            ['Check-out', formatStayDate(r.endDate)],
            ['Nights', r.nights],
            ['Guests', r.guestCount],
            ...(r.extras?.length ? [['Extras', r.extras.map((extra) => extra.name).join(', ')] as [string, React.ReactNode]] : []),
            ['Total', <span key="t" className="font-extrabold text-primary">{formatPounds(r.totalPrice)}</span>],
            ['Email', r.guestEmail],
            ['Phone', r.guestPhone],
            ['Requested', formatDate(r.createdAt)],
        ];
        return (
            <div className="flex flex-col gap-5">
                <div>
                    <p className="text-xl font-bold text-ink">{r.guestName}</p>
                    <p className="text-slate-600">{actionCopy[pending.action].body}</p>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-2xl bg-band p-4 text-[0.95rem]">
                    {rows.map(([label, value]) => (
                        <div key={label} className="contents">
                            <dt className="text-slate-600">{label}</dt>
                            <dd className="break-words text-right font-semibold text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>
                {pending.action === 'cancel' && r.paidAt && (() => {
                    const refund = guestCancellationRefund(new Date(r.startDate), new Date(), r.totalPrice);
                    return (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" data-testid="refund-note">
                            <p className="font-semibold">Refund under the cancellation policy</p>
                            <p>If the guest asked to cancel: {formatPounds(refund.amount)} ({refund.percent}%).</p>
                            <p>If you&apos;re cancelling: the full {formatPounds(r.totalPrice)}.</p>
                        </div>
                    );
                })()}
                {r.message && (
                    <div>
                        <p className="mb-1 text-sm font-semibold text-ink">Their message</p>
                        <p className="whitespace-pre-line rounded-xl border border-line p-3 text-slate-700">{r.message}</p>
                    </div>
                )}
                <div>
                    <label htmlFor="hostMessage" className="mb-1.5 block text-sm font-semibold text-ink">
                        Message to the guest <span className="font-normal text-slate-500">(optional)</span>
                    </label>
                    <textarea
                        id="hostMessage"
                        value={hostMessage}
                        onChange={(event) => setHostMessage(event.target.value)}
                        disabled={isLoading}
                        rows={3}
                        maxLength={2000}
                        className="w-full resize-none rounded-xl border border-line p-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70"
                    />
                </div>
            </div>
        );
    })();

    return (
        <Container>
                <PageHeader title="Booking requests" subtitle="Accept or decline requests from guests, then track payment and door codes." />

                <div className="flex flex-wrap gap-2" role="tablist">
                    {tabs.map((tab) => (
                        <button
                            key={tab.status}
                            role="tab"
                            aria-selected={activeTab === tab.status}
                            onClick={() => setActiveTab(tab.status)}
                            className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition ${
                                activeTab === tab.status
                                    ? 'border-primary bg-primary text-white'
                                    : 'border-line bg-white text-slate-700 hover:border-primary/40'
                            }`}
                        >
                            {tab.label} ({counts[tab.status]})
                        </button>
                    ))}
                </div>

                <div className="mt-6 flex flex-col gap-4">
                    {visible.length === 0 && (
                        <p className="text-slate-600 py-10 text-center">
                            No {activeTab.toLowerCase()} requests.
                        </p>
                    )}

                    {visible.map((request) => (
                        <div
                            key={request.id}
                            className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5 md:flex-row md:items-start"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-lg font-bold text-ink">{request.guestName}</span>
                                    <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${statusStyles[request.status]}`}>
                                        {statusLabels[request.status]}
                                    </span>
                                </div>
                                <div className="text-sm text-slate-600 mt-1">
                                    {request.listing.title} · received {formatDate(request.createdAt)}
                                </div>

                                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                                    <div>
                                        <div className="text-slate-600">Check-in</div>
                                        <div className="font-medium">{formatStayDate(request.startDate)}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-600">Check-out</div>
                                        <div className="font-medium">{formatStayDate(request.endDate)}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-600">Guests / nights</div>
                                        <div className="font-medium">{request.guestCount} / {request.nights}</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-600">Total</div>
                                        <div className="font-medium">{formatPounds(request.totalPrice)}</div>
                                    </div>
                                </div>

                                <div className="mt-3 text-sm flex flex-wrap gap-x-4 gap-y-1">
                                    <a href={`mailto:${request.guestEmail}`} className="font-medium text-primary underline underline-offset-2">{request.guestEmail}</a>
                                    <a href={`tel:${request.guestPhone.replace(/[^\d+]/g, '')}`} className="font-medium text-primary underline underline-offset-2">{request.guestPhone}</a>
                                </div>

                                {request.message && (
                                    <p className="mt-3 text-sm text-slate-700 bg-band rounded-lg p-3 whitespace-pre-line">
                                        {request.message}
                                    </p>
                                )}
                                {request.hostMessage && (
                                    <p className="mt-2 text-sm text-slate-600 whitespace-pre-line">
                                        Your reply: {request.hostMessage}
                                    </p>
                                )}
                                {request.status === 'ACCEPTED' && <BookingPaymentPanel request={request} />}
                            </div>

                            <div className="flex md:flex-col gap-2 md:w-40 shrink-0">
                                {request.status === 'PENDING' && (
                                    <>
                                        <button
                                            onClick={() => openAction(request, 'accept')}
                                            className="min-h-[44px] flex-1 rounded-xl bg-primary px-4 text-sm font-bold text-white transition hover:bg-primary-deep"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            onClick={() => openAction(request, 'decline')}
                                            className="min-h-[44px] flex-1 rounded-xl border border-line px-4 text-sm font-semibold text-ink transition hover:bg-band"
                                        >
                                            Decline
                                        </button>
                                    </>
                                )}
                                {request.status === 'ACCEPTED' && (
                                    <button
                                        onClick={() => openAction(request, 'cancel')}
                                        className="min-h-[44px] flex-1 rounded-xl border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                                    >
                                        Cancel booking
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                <Modal
                    isOpen={!!pending}
                    onClose={closeAction}
                    onSubmit={confirmAction}
                    title={pending ? actionCopy[pending.action].title : ''}
                    body={modalBody || undefined}
                    actionLabel={isLoading ? 'Saving…' : pending ? actionCopy[pending.action].label : ''}
                    secondaryAction={closeAction}
                    secondaryActionLabel="Back"
                    disabled={isLoading}
                />
        </Container>
    );
};

export default RequestsClient;
