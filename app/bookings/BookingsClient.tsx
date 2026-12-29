'use client';

import axios from 'axios';
import Link from 'next/link';
import { Suspense, use, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import type { PastBookings } from '../actions/getHostBookings';
import type { SafeReservation } from '../types';
import Container from '../components/Container';
import Loader from '../components/Loader';
import SlidingMark from '../components/SlidingMark';
import PageHeader from '../components/account/PageHeader';
import ChangeDatesModal from '../components/account/ChangeDatesModal';
import { useConfirm } from '../hooks/useConfirm';
import { collapseRow } from '../libs/collapseRow';
import { errorMessage } from '../libs/errorMessage';
import { groupHostBookings } from '../libs/hostBookings';
import { stayDayKey, ukDateKey } from '../libs/ukTime';
import { Booking, BookingRow } from './BookingRow';
import DecisionModal, { Decision } from './DecisionModal';
import { RequestCard } from './RequestCard';

type View = 'upcoming' | 'past' | 'closed';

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
    const toggle = (id: string) => setOpen((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    // The booking whose popup is open
    const [deciding, setDeciding] = useState<{ request: SafeBookingRequest; action: Decision } | null>(null);
    const [moving, setMoving] = useState<SafeBookingRequest | null>(null);
    const { ask, popup } = useConfirm();

    const closeUp = async (id: string) => {
        await collapseRow(document.getElementById(`stay-${id}`));
        router.refresh();
    };

    // Remove a booking that was added by hand (no email is sent)
    const remove = async ({ id }: SafeReservation) => {
        if (!await ask({
            title: 'Cancel this booking?',
            body: "The dates will open up again on the website. Let the guest know yourself: this doesn't email them. You can't undo this.",
            action: 'Cancel booking',
            keep: 'Keep booking',
        })) return;
        try {
            await axios.delete(`/api/reservations/${id}`);
            toast.success('Booking cancelled');
            await closeUp(id);
        } catch (error) {
            toast.error(errorMessage(error, 'Could not cancel the booking'));
        }
    };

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
                            <RequestCard key={request.id} request={request} onDecide={(r, action) => setDeciding({ request: r, action })} />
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
                                expanded={open.has(booking.id)}
                                onToggle={() => toggle(booking.id)}
                                actions={{
                                    cancel: (request) => setDeciding({ request, action: 'cancel' }),
                                    changeDates: setMoving,
                                    remove,
                                }}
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

            {deciding && (
                <DecisionModal
                    {...deciding}
                    today={today}
                    onClose={() => setDeciding(null)}
                    onDone={() => {
                        // Keep an accepted booking open so payment and the door code are right there
                        if (deciding.action === 'accept') setOpen((current) => new Set(current).add(deciding.request.id));
                        setDeciding(null);
                        closeUp(deciding.request.id);
                    }}
                />
            )}
            {moving && <ChangeDatesModal request={moving} today={today} onClose={() => setMoving(null)} />}
            {popup}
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

export default BookingsClient;
