'use client';

import axios from 'axios';
import Link from 'next/link';
import { Suspense, use, useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { differenceInCalendarDays, format } from 'date-fns';
import { IoChevronDown } from 'react-icons/io5';
import { PiMoon, PiUsers } from 'react-icons/pi';
import IconFacts, { IconFact } from '../components/IconFacts';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import type { PastBookings } from '../actions/getHostBookings';
import type { SafeReservation } from '../types';
import Container from '../components/Container';
import Loader from '../components/Loader';
import SlidingMark from '../components/SlidingMark';
import PageHeader from '../components/account/PageHeader';
import ChangeDatesModal from '../components/account/ChangeDatesModal';
import BookingPaymentPanel, { DetailRow } from '../components/account/BookingPaymentPanel';
import Modal from '../components/modals/Modal';
import { formatPounds } from '../libs/money';
import { bookingRefund } from '../libs/cancellation';
import { toCalendarDay } from '../libs/stayDates';
import { bookingTodo, groupHostBookings, HostBooking } from '../libs/hostBookings';
import { stayDayKey, ukDateKey } from '../libs/ukTime';
import { amountPaid } from '../libs/amountPaid';
import { collapseRow } from '../libs/collapseRow';
import { shake } from '../libs/shake';
import { statusChip } from '../libs/statusChip';
import { RESERVATION_KIND_LABEL } from '../libs/reservationSource';

type Booking = HostBooking<SafeBookingRequest, SafeReservation>;
type RequestAction = 'accept' | 'decline' | 'cancel';
type CancelledBy = 'guest' | 'host';
type View = 'upcoming' | 'past' | 'closed';

const actionCopy: Record<RequestAction, { title: string; label: string; done: string; body: string }> = {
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

// In UK time wherever it's read, so the server and the browser agree
const receivedOn = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/London' });
const dayFmt = (iso: string, pattern: string) => format(toCalendarDay(iso), pattern);
const nightsBetween = (start: string, end: string) => differenceInCalendarDays(toCalendarDay(end), toCalendarDay(start));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Nights and guests as icon + number, like the home cards
const stayFacts = (nights: number, guests?: number | null): IconFact[] => [
    { icon: PiMoon, value: nights, label: plural(nights, 'night') },
    ...(guests ? [{ icon: PiUsers, value: guests, label: plural(guests, 'guest') }] : []),
];
const dateRange = (start: string, end: string) => {
    const sameYear = toCalendarDay(start).getFullYear() === toCalendarDay(end).getFullYear();
    return `${dayFmt(start, sameYear ? 'EEE d MMM' : 'EEE d MMM yyyy')} – ${dayFmt(end, 'EEE d MMM yyyy')}`;
};

const chipStyles = {
    website: `${statusChip} text-primary`,
    airbnb: `${statusChip} text-rose-700`,
    manual: `${statusChip} text-emerald-700`,
    blocked: `${statusChip} text-slate-500`,
    todo: `${statusChip} text-amber-700`,
    ready: `${statusChip} text-emerald-700`,
    now: `${statusChip} text-primary`,
    closed: `${statusChip} text-slate-500`,
    cancelled: `${statusChip} text-red-700`,
};

const buttonPrimary = 'press inline-flex min-h-[44px] items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-60';
const buttonSecondary = 'press inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-white px-5 text-sm font-semibold text-ink transition hover:bg-band disabled:opacity-60';
const buttonDanger = 'press inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-200 bg-white px-5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60';

interface BookingsClientProps {
    requests: SafeBookingRequest[];
    reservations: SafeReservation[];
    // Past and cancelled stays arrive after the page, for the tabs that show them
    past: Promise<PastBookings>;
    pastCount: number;
    closedCount: number;
}

const BookingsClient: React.FC<BookingsClientProps> = ({ requests, reservations, past, pastCount, closedCount }) => {
    const router = useRouter();
    const today = ukDateKey();
    const groups = useMemo(() => groupHostBookings(requests, reservations, today), [requests, reservations, today]);

    const [view, setView] = useState<View>('upcoming');
    const [open, setOpen] = useState<Set<string>>(() => new Set());
    const toggle = useCallback((id: string) => setOpen((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    }), []);

    // Accept, decline or cancel a request (emails the guest)
    const [pending, setPending] = useState<{ request: SafeBookingRequest; action: RequestAction } | null>(null);
    const [hostMessage, setHostMessage] = useState('');
    const [cancelledBy, setCancelledBy] = useState<CancelledBy | null>(null);
    const [whoMissing, setWhoMissing] = useState(false);
    const [requestedOn, setRequestedOn] = useState(today);
    const [calendarUnchecked, setCalendarUnchecked] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const openAction = useCallback((request: SafeBookingRequest, action: RequestAction) => {
        setHostMessage('');
        setCancelledBy(null);
        setWhoMissing(false);
        setRequestedOn(today);
        setCalendarUnchecked(false);
        setPending({ request, action });
    }, [today]);
    const closeAction = useCallback(() => { if (!isLoading) setPending(null); }, [isLoading]);
    const confirmAction = useCallback(async () => {
        if (!pending) return;
        const isPaidCancel = pending.action === 'cancel' && amountPaid(pending.request) > 0;
        if (isPaidCancel && !cancelledBy) {
            setWhoMissing(true);
            shake(document.getElementById('who-is-cancelling'));
            return;
        }
        setIsLoading(true);
        try {
            const { data } = await axios.patch(`/api/booking-requests/${pending.request.id}`, {
                action: pending.action,
                message: hostMessage || undefined,
                ...(pending.action === 'cancel' && cancelledBy ? { cancelledBy, requestedOn: cancelledBy === 'guest' ? requestedOn : undefined } : {}),
                ...(calendarUnchecked ? { skipCalendarCheck: true } : {}),
            });
            toast.success(data.refundAmount ? `Booking cancelled. Pay back ${formatPounds(data.refundAmount)}${pending.request.refundInSumUp ? ' in SumUp' : ''}.` : actionCopy[pending.action].done, data.refundAmount ? { duration: 10000 } : undefined);
            if (data.doorCodeMayStillSend) toast.error('The door code email for today could not be stopped. Change the lockbox code.', { duration: 10000 });
            if (!data.emailSent) toast.error('The guest email could not be sent. Please contact the guest directly.');
            // Keep an accepted booking open so payment and the door code are right there
            if (pending.action === 'accept') setOpen((current) => new Set(current).add(pending.request.id));
            setPending(null);
            await collapseRow(document.getElementById(`stay-${pending.request.id}`));
            router.refresh();
        } catch (error) {
            const data = axios.isAxiosError<{ error?: string; code?: string }>(error) ? error.response?.data : undefined;
            if (data?.code === 'calendar-unchecked') setCalendarUnchecked(true);
            else toast.error(data?.error || 'Something went wrong');
        } finally {
            setIsLoading(false);
        }
    }, [pending, hostMessage, cancelledBy, requestedOn, calendarUnchecked, router]);

    // Move an accepted booking to other dates (emails the guest)
    const [moving, setMoving] = useState<SafeBookingRequest | null>(null);

    // Remove a booking that was added by hand (no email is sent)
    const [removing, setRemoving] = useState<SafeReservation | null>(null);
    const [isRemoving, setIsRemoving] = useState(false);
    const confirmRemove = useCallback(async () => {
        if (!removing) return;
        setIsRemoving(true);
        try {
            await axios.delete(`/api/reservations/${removing.id}`);
            toast.success('Booking cancelled');
            setRemoving(null);
            await collapseRow(document.getElementById(`stay-${removing.id}`));
            router.refresh();
        } catch (error) {
            const message = axios.isAxiosError<{ error?: string }>(error) ? error.response?.data?.error : undefined;
            toast.error(message || 'Could not cancel the booking');
        } finally {
            setIsRemoving(false);
        }
    }, [removing, router]);

    const keepBooking = () => { if (!isRemoving) setRemoving(null); };

    const views: { value: View; label: string; short?: string; count: number }[] = [
        { value: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
        { value: 'past', label: 'Past', count: pastCount },
        { value: 'closed', label: 'Declined and cancelled', short: 'Cancelled', count: closedCount },
    ];

    return (
        <Container>
            <PageHeader title="Bookings" />

            {groups.waiting.length > 0 && (
                <section aria-labelledby="waiting-title" className="mb-10">
                    <h2 id="waiting-title" className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
                        Waiting for you
                        <span className="font-semibold text-slate-500">{groups.waiting.length}</span>
                    </h2>
                    <ul className="divide-y divide-line border-y border-line">
                        {groups.waiting.map((request) => (
                            <RequestCard key={request.id} request={request} onAction={openAction} />
                        ))}
                    </ul>
                </section>
            )}

            <div
                role="tablist"
                aria-label="Show"
                // Left and right arrows move between the tabs, as screen readers say they do
                onKeyDown={(event) => {
                    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
                    if (!step) return;
                    event.preventDefault();
                    const next = (views.findIndex((tab) => tab.value === view) + step + views.length) % views.length;
                    setView(views[next].value);
                    event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
                }}
                className="group relative mb-5 flex gap-5 overflow-x-auto border-b border-line sm:gap-7">
                {views.map((tab) => (
                    <button
                        key={tab.value}
                        type="button"
                        role="tab"
                        aria-selected={view === tab.value}
                        tabIndex={view === tab.value ? 0 : -1}
                        onClick={() => setView(tab.value)}
                        className={`-mb-px min-h-[44px] shrink-0 border-b-2 text-sm font-semibold transition-[color] ${view === tab.value ? 'border-primary text-primary group-data-[sliding]:border-transparent' : 'border-transparent text-slate-600 hover:text-ink'}`}
                    >
                        {tab.short ? <><span className="sm:hidden">{tab.short}</span><span className="hidden sm:inline">{tab.label}</span></> : tab.label}
                        {' '}<span className="font-medium text-slate-500">{tab.count}</span>
                    </button>
                ))}
                <SlidingMark className="-bottom-px h-0.5 bg-primary" />
            </div>

            {view === 'upcoming' ? (
                groups.upcoming.length === 0 ? (
                    <p className="py-10 text-center text-slate-600">
                        Nothing booked yet. Accepted requests, Airbnb stays and bookings you add by hand will appear here.
                    </p>
                ) : (
                    <MonthGroups
                        bookings={groups.upcoming}
                        render={(booking) => (
                            <BookingRow
                                key={booking.id}
                                booking={booking}
                                today={today}
                                isPast={false}
                                expanded={open.has(booking.id)}
                                onToggle={() => toggle(booking.id)}
                                onCancelRequest={(r) => openAction(r, 'cancel')}
                                onChangeDates={setMoving}
                                onRemove={setRemoving}
                            />
                        )}
                    />
                )
            ) : (
                <Suspense fallback={<Loader />}>
                    <EndedStays past={past} view={view} today={today} open={open} onToggle={toggle} />
                </Suspense>
            )}

            <p className="mt-8 text-sm text-slate-600">
                Blocked dates show on the <Link href="/calendar" className="font-semibold text-primary underline underline-offset-2">calendar</Link>.
                To block dates or add a booking taken by phone, open the home under <Link href="/listings" className="font-semibold text-primary underline underline-offset-2">Homes</Link>.
            </p>

            <Modal
                isOpen={!!pending}
                onClose={closeAction}
                onSubmit={confirmAction}
                title={pending ? actionCopy[pending.action].title : ''}
                body={pending ? <ActionBody request={pending.request} action={pending.action} message={hostMessage} onMessage={setHostMessage} disabled={isLoading} cancelledBy={cancelledBy} onCancelledBy={setCancelledBy} whoMissing={whoMissing && !cancelledBy} requestedOn={requestedOn} onRequestedOn={setRequestedOn} today={today} calendarUnchecked={calendarUnchecked} /> : undefined}
                actionLabel={isLoading ? 'Saving…' : calendarUnchecked ? 'Accept anyway' : pending ? actionCopy[pending.action].label : ''}
                secondaryAction={closeAction}
                secondaryActionLabel="Back"
                disabled={isLoading}
                danger={pending?.action === 'cancel'}
                footer={pending?.action === 'accept' ? (
                    <p className="text-center text-sm text-slate-600">Accepting will block these dates.</p>
                ) : undefined}
            />

            {moving && <ChangeDatesModal key={moving.id} request={moving} today={today} onClose={() => setMoving(null)} />}

            <Modal
                isOpen={!!removing}
                onClose={keepBooking}
                onSubmit={confirmRemove}
                title="Cancel this booking?"
                body={
                    <p className="text-center text-slate-600">
                        The dates will open up again on the website. Let the guest know yourself: this doesn&apos;t email them. You can&apos;t undo this.
                    </p>
                }
                actionLabel={isRemoving ? 'Cancelling…' : 'Cancel booking'}
                secondaryAction={keepBooking}
                secondaryActionLabel="Keep booking"
                disabled={isRemoving}
                danger
            />
        </Container>
    );
};

// The Past and Cancelled tabs
const EndedStays: React.FC<{ past: Promise<PastBookings>; view: View; today: string; open: Set<string>; onToggle: (id: string) => void }> = ({ past, view, today, open, onToggle }) => {
    const { requests, reservations } = use(past);
    const groups = useMemo(() => groupHostBookings(requests, reservations, today), [requests, reservations, today]);
    const row = (booking: Booking) => (
        <BookingRow
            key={booking.id}
            booking={booking}
            today={today}
            isPast
            expanded={open.has(booking.id)}
            onToggle={() => onToggle(booking.id)}
        />
    );
    if (view === 'past') {
        return groups.past.length === 0
            ? <p className="py-10 text-center text-slate-600">No past stays yet.</p>
            : <MonthGroups bookings={groups.past} render={row} />;
    }
    return groups.closed.length === 0 ? (
        <p className="py-10 text-center text-slate-600">No declined or cancelled requests.</p>
    ) : (
        <ul className="divide-y divide-line border-y border-line">
            {groups.closed.map((request) => row({
                type: 'request', id: request.id, request, start: stayDayKey(request.startDate), end: stayDayKey(request.endDate),
            }))}
        </ul>
    );
};

// Stays grouped under a heading per month of check-in
const MonthGroups: React.FC<{ bookings: Booking[]; render: (booking: Booking) => React.ReactNode }> = ({ bookings, render }) => {
    const months: { key: string; label: string; items: Booking[] }[] = [];
    bookings.forEach((booking) => {
        const key = booking.start.slice(0, 7);
        let month = months[months.length - 1];
        if (!month || month.key !== key) {
            month = { key, label: format(new Date(`${key}-01T12:00:00`), 'MMMM yyyy'), items: [] };
            months.push(month);
        }
        month.items.push(booking);
    });
    return (
        <div className="space-y-8">
            {months.map((month) => (
                <section key={month.key} aria-label={month.label}>
                    <h2 className="mb-3 text-sm font-semibold text-slate-500">{month.label}</h2>
                    <ul className="divide-y divide-line border-y border-line">{month.items.map(render)}</ul>
                </section>
            ))}
        </div>
    );
};

// A request waiting for an answer: everything needed to decide, and the buttons
const RequestCard: React.FC<{ request: SafeBookingRequest; onAction: (r: SafeBookingRequest, a: RequestAction) => void }> = ({ request, onAction }) => (
    <li id={`stay-${request.id}`} className="py-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
                <p className="text-lg font-bold text-ink">{request.guestName}</p>
                <p className="text-sm text-slate-600">{request.listing.title} · received {receivedOn.format(new Date(request.createdAt))}</p>
                <p className="mt-3 font-semibold text-ink">{dateRange(request.startDate, request.endDate)}</p>
                <IconFacts facts={stayFacts(request.nights, request.guestCount)} className="text-sm text-slate-700" />
                <p className="text-sm text-slate-700">
                    {request.extras?.length ? <>{request.extras.map((extra) => extra.name).join(', ')} · </> : null}
                    <span className="font-bold text-ink">{formatPounds(request.totalPrice)}</span>
                </p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <a href={`mailto:${request.guestEmail}`} className="font-medium text-primary underline underline-offset-2">{request.guestEmail}</a>
                    <a href={`tel:${request.guestPhone.replace(/[^\d+]/g, '')}`} className="font-medium text-primary underline underline-offset-2">{request.guestPhone}</a>
                </p>
                {request.message && (
                    <p className="mt-3 whitespace-pre-line rounded-xl bg-band p-3 text-sm text-slate-700">{request.message}</p>
                )}
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-2 md:w-40 md:grid-cols-1">
                <button type="button" onClick={() => onAction(request, 'accept')} className={buttonPrimary}>Accept</button>
                <button type="button" onClick={() => onAction(request, 'decline')} className={buttonSecondary}>Decline</button>
            </div>
        </div>
    </li>
);

interface BookingRowProps {
    booking: Booking;
    today: string;
    isPast?: boolean;
    expanded: boolean;
    onToggle: () => void;
    onCancelRequest?: (request: SafeBookingRequest) => void;
    onChangeDates?: (request: SafeBookingRequest) => void;
    onRemove?: (reservation: SafeReservation) => void;
}

// One stay: a summary line you can open for the details and actions
const BookingRow: React.FC<BookingRowProps> = ({ booking, today, isPast, expanded, onToggle, onCancelRequest, onChangeDates, onRemove }) => {
    const request = booking.type === 'request' ? booking.request : null;
    const reservation = booking.type === 'reservation' ? booking.reservation : null;
    const kind = booking.type === 'request' ? 'website' : booking.kind;
    const startIso = request?.startDate ?? reservation!.startDate;
    const endIso = request?.endDate ?? reservation!.endDate;
    const listingTitle = request?.listing.title ?? reservation!.listing.title;
    const nights = request?.nights ?? nightsBetween(startIso, endIso);
    const total = request?.totalPrice ?? (kind === 'airbnb' ? 0 : reservation!.totalPrice);
    const guest = request?.guestName
        ?? reservation?.guestName
        ?? (kind === 'airbnb' ? 'Airbnb guest' : kind === 'manual' ? 'Direct booking' : 'Website booking');
    const stayingNow = booking.start <= today && booking.end > today;
    const todo = request && !isPast ? bookingTodo(request) : null;
    const detailsId = `booking-${booking.id}`;

    const status = request?.status === 'DECLINED' ? <span className={chipStyles.closed}>Declined</span>
        : request?.status === 'CANCELLED' ? <span className={chipStyles.cancelled}>Cancelled</span>
        : stayingNow ? <span className={chipStyles.now}>Staying now</span>
        : todo === 'payment' ? <span className={request?.paymentOverdue ? chipStyles.cancelled : chipStyles.todo}>{request?.paymentOverdue ? 'Payment overdue' : 'Awaiting payment'}</span>
        : todo === 'door-code' ? <span className={chipStyles.todo}>Paid · no door code</span>
        : request && !isPast ? <span className={chipStyles.ready}>Paid</span>
        : null;

    const hasDetails = kind !== 'airbnb';

    return (
        <li id={`stay-${booking.id}`} data-testid="booking-row">
            <div className="flex items-stretch">
                {/* Check-in day, easy to scan down the list */}
                <div className="flex w-14 shrink-0 flex-col items-center justify-center py-3 text-center sm:w-16">
                    <span className="text-xs font-semibold text-slate-500">{dayFmt(startIso, 'EEE')}</span>
                    <span className="text-2xl font-extrabold leading-none text-ink">{dayFmt(startIso, 'd')}</span>
                    <span className="text-xs font-semibold text-slate-500">{dayFmt(startIso, 'MMM')}</span>
                </div>
                <button
                    type="button"
                    onClick={hasDetails ? onToggle : undefined}
                    disabled={!hasDetails}
                    aria-expanded={hasDetails ? expanded : undefined}
                    aria-controls={hasDetails ? detailsId : undefined}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-4 text-left transition enabled:hover:bg-band/60"
                >
                    <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-bold text-ink">{guest}</span>
                            <span className={chipStyles[kind]}>{RESERVATION_KIND_LABEL[kind]}</span>
                            {status}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-slate-600">{listingTitle}</span>
                        <IconFacts facts={stayFacts(nights, request?.guestCount)} className="mt-0.5 text-sm text-slate-700" />
                        <span className="block text-sm text-slate-700">Checkout {dayFmt(endIso, 'EEE d MMM')}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                        {total > 0 && <span className="font-bold text-ink">{formatPounds(total)}</span>}
                        {hasDetails
                            ? <IoChevronDown aria-hidden="true" className={`text-slate-500 transition ${expanded ? 'rotate-180' : ''}`} />
                            : <span className="text-xs text-slate-500">On Airbnb</span>}
                        <span className="sr-only">{expanded ? 'Hide details' : 'Show details'}</span>
                    </span>
                </button>
            </div>

            {hasDetails && expanded && (
                <div id={detailsId} className="pb-5 pl-3 pr-3 sm:pl-[4.75rem]">
                    {request ? (
                        <RequestDetails request={request} isPast={!!isPast} onCancel={onCancelRequest} onChangeDates={booking.start > today ? onChangeDates : undefined} />
                    ) : (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="text-sm text-slate-700">
                                <p className="font-semibold text-ink">{dateRange(startIso, endIso)}</p>
                                {reservation!.note && <p className="mt-1">{reservation!.note}</p>}
                                {kind === 'manual' && (
                                    <p className="mt-1 text-slate-600">
                                        Added by hand. Edit it on the <Link href={`/listings/${reservation!.listingId}/manage`} className="font-semibold text-primary underline underline-offset-2">home&apos;s page</Link>.
                                    </p>
                                )}
                            </div>
                            {!isPast && onRemove && (
                                <button type="button" onClick={() => onRemove(reservation!)} className={buttonDanger}>Cancel booking</button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </li>
    );
};

// So a try-out doesn't count towards the reply time guests are shown
const PracticeTick: React.FC<{ request: SafeBookingRequest }> = ({ request }) => {
    const [practice, setPractice] = useState(request.practice);
    const change = async (value: boolean) => {
        setPractice(value);
        try {
            await axios.put(`/api/booking-requests/${request.id}/practice`, { practice: value });
        } catch {
            setPractice(!value);
            toast.error("That couldn't be saved. Please try again.");
        }
    };
    return (
        <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-sm text-slate-700">
            <input type="checkbox" checked={practice} onChange={(event) => change(event.target.checked)} className="h-5 w-5 shrink-0 accent-primary" />
            Practice booking, leave it out of our reply time
        </label>
    );
};

// Everything about a website booking as one list: guest, price, payment and door code
const RequestDetails: React.FC<{ request: SafeBookingRequest; isPast: boolean; onCancel?: (r: SafeBookingRequest) => void; onChangeDates?: (r: SafeBookingRequest) => void }> = ({ request, isPast, onCancel, onChangeDates }) => {
    const details: DetailRow[] = [
        {
            label: 'Dates',
            value: <>
                {dateRange(request.startDate, request.endDate)}
                {request.dateChanges.map((move) => (
                    <span key={move.changedAt} className="block font-normal text-slate-600">Moved {receivedOn.format(new Date(move.changedAt))}, was {dateRange(move.startDate, move.endDate)}</span>
                ))}
            </>,
            action: request.status === 'ACCEPTED' && !isPast && onChangeDates && (
                <button type="button" onClick={() => onChangeDates(request)} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Change dates</button>
            ),
        },
        { label: 'Guests', value: request.guestCount },
        ...(request.extras?.length ? [{ label: 'Extras', value: request.extras.map((extra) => extra.name).join(', ') }] : []),
        { label: 'Total', value: formatPounds(request.totalPrice) },
        { label: 'Email', value: <a href={`mailto:${request.guestEmail}`} className="text-primary underline underline-offset-2">{request.guestEmail}</a> },
        { label: 'Phone', value: <a href={`tel:${request.guestPhone.replace(/[^\d+]/g, '')}`} className="text-primary underline underline-offset-2">{request.guestPhone}</a> },
        { label: 'Requested', value: format(new Date(request.createdAt), 'd MMM yyyy') },
        ...(request.hostMessage ? [{ label: 'Your reply', value: <span className="whitespace-pre-line font-normal">{request.hostMessage}</span> }] : []),
    ];
    return (
        <div className="max-w-2xl">
            {request.message && (
                <p className="mb-3 whitespace-pre-line rounded-xl bg-band p-3 text-sm text-slate-700">{request.message}</p>
            )}
            {request.status === 'ACCEPTED' ? (
                <BookingPaymentPanel
                    request={request}
                    details={details}
                    onCancel={!isPast && onCancel ? () => onCancel(request) : undefined}
                />
            ) : (
                <dl className="divide-y divide-line text-sm">
                    {details.map((row) => (
                        <div key={row.label} className="flex justify-between gap-4 py-2.5">
                            <dt className="shrink-0 text-slate-600">{row.label}</dt>
                            <dd className="min-w-0 break-words text-right font-semibold text-ink">{row.value}</dd>
                        </div>
                    ))}
                </dl>
            )}
            <PracticeTick request={request} />
        </div>
    );
};

// Body of the accept / decline / cancel dialog
const ActionBody: React.FC<{
    request: SafeBookingRequest;
    action: RequestAction;
    message: string;
    onMessage: (value: string) => void;
    disabled: boolean;
    cancelledBy: CancelledBy | null;
    onCancelledBy: (value: CancelledBy) => void;
    whoMissing: boolean;
    requestedOn: string;
    onRequestedOn: (value: string) => void;
    today: string;
    calendarUnchecked: boolean;
}> = ({ request: r, action, message, onMessage, disabled, cancelledBy, onCancelledBy, whoMissing, requestedOn, onRequestedOn, today, calendarUnchecked }) => {
    const rows: [string, React.ReactNode][] = [
        ['Home', r.listing.title],
        ['Check-in', dayFmt(r.startDate, 'EEE d MMM yyyy')],
        ['Check-out', dayFmt(r.endDate, 'EEE d MMM yyyy')],
        ['Nights', r.nights],
        ['Guests', r.guestCount],
        ...(r.extras?.length ? [['Extras', r.extras.map((extra) => extra.name).join(', ')] as [string, React.ReactNode]] : []),
        ['Total', <span key="t" className="font-extrabold text-primary">{formatPounds(r.totalPrice)}</span>],
    ];
    const paid = amountPaid(r);
    const refund = requestedOn ? bookingRefund(r, requestedOn, paid) : null;
    return (
        <div className="flex flex-col gap-5">
            <div>
                <p className="text-xl font-bold text-ink">{r.guestName}</p>
                <p className="text-slate-600">{actionCopy[action].body}</p>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-2xl bg-band p-4 text-[0.95rem]">
                {rows.map(([label, value]) => (
                    <div key={label} className="contents">
                        <dt className="text-slate-600">{label}</dt>
                        <dd className="break-words text-right font-semibold text-ink">{value}</dd>
                    </div>
                ))}
            </dl>
            {calendarUnchecked && (
                <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    We couldn&apos;t check the Airbnb calendar just now. Look on Airbnb that these dates are still free before you accept.
                </p>
            )}
            {action === 'cancel' && paid > 0 && (
                <fieldset id="who-is-cancelling" className="flex flex-col gap-3">
                    <legend className="mb-1.5 text-sm font-semibold text-ink">Who is cancelling?</legend>
                    {([['guest', 'The guest asked to cancel'], ['host', 'We are cancelling']] as const).map(([value, label]) => (
                        <label key={value} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-line px-3 text-sm text-ink">
                            <input type="radio" name="cancelledBy" value={value} checked={cancelledBy === value} onChange={() => onCancelledBy(value)} disabled={disabled} />
                            {label}
                        </label>
                    ))}
                    {whoMissing && <p role="alert" className="text-sm font-medium text-rose-700">Choose who is cancelling, so the guest gets the right refund.</p>}
                    {cancelledBy === 'guest' && (
                        <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
                            Day they asked
                            <input
                                type="date"
                                value={requestedOn}
                                min={ukDateKey(new Date(r.createdAt))}
                                max={today}
                                onChange={(event) => onRequestedOn(event.target.value)}
                                disabled={disabled}
                                className="min-h-[44px] rounded-xl border border-field px-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                            />
                        </label>
                    )}
                    {cancelledBy && (cancelledBy === 'host' || refund) && (
                        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" data-testid="refund-note">
                            Refund to pay: <strong>{formatPounds(cancelledBy === 'host' ? paid : refund!.amount)}</strong> ({cancelledBy === 'host' ? 100 : refund!.percent}%). The guest&apos;s email will say this.{r.refundInSumUp && ' They paid by card, so refund it in SumUp.'}
                        </p>
                    )}
                </fieldset>
            )}
            <div>
                <label htmlFor="hostMessage" className="mb-1.5 block text-sm font-semibold text-ink">
                    Message to the guest <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <textarea
                    id="hostMessage"
                    value={message}
                    onChange={(event) => onMessage(event.target.value)}
                    disabled={disabled}
                    rows={3}
                    maxLength={2000}
                    className="w-full resize-none rounded-xl border border-field p-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70"
                />
            </div>
        </div>
    );
};

export default BookingsClient;
