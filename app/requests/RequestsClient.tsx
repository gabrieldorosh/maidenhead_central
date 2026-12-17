'use client';

import axios from 'axios';
import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import { toCalendarDay } from '@/app/libs/stayDates';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import Container from '../components/Container';
import Heading from '../components/Heading';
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
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    ACCEPTED: 'bg-green-50 text-green-700 border-green-200',
    DECLINED: 'bg-neutral-100 text-neutral-600 border-neutral-200',
    CANCELLED: 'bg-red-50 text-red-700 border-red-200',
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

    const modalBody = pending && (
        <div className="flex flex-col gap-4">
            <p className="text-neutral-600">
                <span className="font-semibold text-neutral-900">{pending.request.guestName}</span>,{' '}
                {formatStayDate(pending.request.startDate)} to {formatStayDate(pending.request.endDate)} at{' '}
                {pending.request.listing.title}.
            </p>
            <p className="text-sm text-neutral-500">{actionCopy[pending.action].body}</p>
            <div>
                <label htmlFor="hostMessage" className="block text-sm font-medium text-neutral-700 mb-2">
                    Message to the guest (optional)
                </label>
                <textarea
                    id="hostMessage"
                    value={hostMessage}
                    onChange={(event) => setHostMessage(event.target.value)}
                    disabled={isLoading}
                    rows={3}
                    maxLength={2000}
                    className="w-full p-3 border border-neutral-300 rounded-md outline-none transition focus:border-black resize-none disabled:opacity-70"
                />
            </div>
        </div>
    );

    return (
        <Container>
            <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
                <Heading level={1} title="Booking requests" subtitle="Accept or decline requests from guests" />

                <div className="mt-6 flex flex-wrap gap-2" role="tablist">
                    {tabs.map((tab) => (
                        <button
                            key={tab.status}
                            role="tab"
                            aria-selected={activeTab === tab.status}
                            onClick={() => setActiveTab(tab.status)}
                            className={`px-4 py-2 rounded-full text-sm font-medium border transition ${
                                activeTab === tab.status
                                    ? 'bg-neutral-900 text-white border-neutral-900'
                                    : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                            }`}
                        >
                            {tab.label} ({counts[tab.status]})
                        </button>
                    ))}
                </div>

                <div className="mt-6 mb-16 flex flex-col gap-4">
                    {visible.length === 0 && (
                        <p className="text-neutral-500 py-10 text-center">
                            No {activeTab.toLowerCase()} requests.
                        </p>
                    )}

                    {visible.map((request) => (
                        <div
                            key={request.id}
                            className="border border-neutral-200 rounded-xl p-5 flex flex-col md:flex-row md:items-start gap-4"
                        >
                            <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-lg">{request.guestName}</span>
                                    <span className={`text-xs px-2 py-0.5 rounded-full border ${statusStyles[request.status]}`}>
                                        {request.status.toLowerCase()}
                                    </span>
                                </div>
                                <div className="text-sm text-neutral-500 mt-1">
                                    {request.listing.title} · received {formatDate(request.createdAt)}
                                </div>

                                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                                    <div>
                                        <div className="text-neutral-500">Check-in</div>
                                        <div className="font-medium">{formatStayDate(request.startDate)}</div>
                                    </div>
                                    <div>
                                        <div className="text-neutral-500">Check-out</div>
                                        <div className="font-medium">{formatStayDate(request.endDate)}</div>
                                    </div>
                                    <div>
                                        <div className="text-neutral-500">Guests / nights</div>
                                        <div className="font-medium">{request.guestCount} / {request.nights}</div>
                                    </div>
                                    <div>
                                        <div className="text-neutral-500">Total</div>
                                        <div className="font-medium">£{request.totalPrice}</div>
                                    </div>
                                </div>

                                <div className="mt-3 text-sm flex flex-wrap gap-x-4 gap-y-1">
                                    <a href={`mailto:${request.guestEmail}`} className="underline">{request.guestEmail}</a>
                                    <a href={`tel:${request.guestPhone.replace(/[^\d+]/g, '')}`} className="underline">{request.guestPhone}</a>
                                </div>

                                {request.message && (
                                    <p className="mt-3 text-sm text-neutral-700 bg-neutral-50 rounded-lg p-3 whitespace-pre-line">
                                        {request.message}
                                    </p>
                                )}
                                {request.hostMessage && (
                                    <p className="mt-2 text-sm text-neutral-500 whitespace-pre-line">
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
                                            className="flex-1 px-4 py-2 rounded-lg bg-neutral-900 text-white text-sm font-semibold hover:opacity-80 transition"
                                        >
                                            Accept
                                        </button>
                                        <button
                                            onClick={() => openAction(request, 'decline')}
                                            className="flex-1 px-4 py-2 rounded-lg border border-neutral-300 text-sm font-semibold hover:border-neutral-900 transition"
                                        >
                                            Decline
                                        </button>
                                    </>
                                )}
                                {request.status === 'ACCEPTED' && (
                                    <button
                                        onClick={() => openAction(request, 'cancel')}
                                        className="flex-1 px-4 py-2 rounded-lg border border-red-300 text-red-700 text-sm font-semibold hover:border-red-600 transition"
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
                    actionLabel={isLoading ? 'Saving...' : pending ? actionCopy[pending.action].label : ''}
                    secondaryAction={closeAction}
                    secondaryActionLabel="Back"
                    disabled={isLoading}
                />
            </section>
        </Container>
    );
};

export default RequestsClient;
