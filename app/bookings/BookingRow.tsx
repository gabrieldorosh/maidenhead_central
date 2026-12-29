'use client';

import axios from 'axios';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { differenceInCalendarDays, format } from 'date-fns';
import { IoChevronDown } from 'react-icons/io5';

import type { SafeBookingRequest } from '../actions/getBookingRequests';
import type { SafeReservation } from '../types';
import IconFacts, { stayFacts } from '../components/IconFacts';
import BookingPaymentPanel, { DetailList, DetailRow } from '../components/account/BookingPaymentPanel';
import { bookingTodo, HostBooking } from '../libs/hostBookings';
import { formatPounds } from '../libs/money';
import { RESERVATION_KIND_LABEL } from '../libs/reservationSource';
import { statusChip } from '../libs/statusChip';
import { toCalendarDay } from '../libs/stayDates';
import { dateRange, formatDay, formatMoment } from './bookingFormat';

export type Booking = HostBooking<SafeBookingRequest, SafeReservation>;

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

interface BookingRowProps {
    booking: Booking;
    today: string;
    expanded: boolean;
    onToggle: () => void;
    // Only for stays that haven't ended
    actions?: {
        cancel: (request: SafeBookingRequest) => void;
        changeDates: (request: SafeBookingRequest) => void;
        remove: (reservation: SafeReservation) => void;
    };
}

// One stay: a summary line you can open for the details and actions
export const BookingRow: React.FC<BookingRowProps> = ({ booking, today, expanded, onToggle, actions }) => {
    const request = booking.type === 'request' ? booking.request : null;
    const reservation = booking.type === 'reservation' ? booking.reservation : null;
    const kind = booking.type === 'request' ? 'website' : booking.kind;
    const startIso = request?.startDate ?? reservation!.startDate;
    const endIso = request?.endDate ?? reservation!.endDate;
    const listingTitle = request?.listing.title ?? reservation!.listing.title;
    const nights = request?.nights ?? differenceInCalendarDays(toCalendarDay(endIso), toCalendarDay(startIso));
    const total = request?.totalPrice ?? (kind === 'airbnb' ? 0 : reservation!.totalPrice);
    const guest = request?.guestName
        ?? reservation?.guestName
        ?? (kind === 'airbnb' ? 'Airbnb guest' : kind === 'manual' ? 'Direct booking' : 'Website booking');
    const stayingNow = booking.start <= today && booking.end > today;
    const todo = request && actions ? bookingTodo(request) : null;
    const detailsId = `booking-${booking.id}`;

    const status = request?.status === 'DECLINED' ? <span className={chipStyles.closed}>Declined</span>
        : request?.status === 'CANCELLED' ? <span className={chipStyles.cancelled}>Cancelled</span>
        : stayingNow ? <span className={chipStyles.now}>Staying now</span>
        : todo === 'payment' ? <span className={request?.paymentOverdue ? chipStyles.cancelled : chipStyles.todo}>{request?.paymentOverdue ? 'Payment overdue' : 'Awaiting payment'}</span>
        : todo === 'door-code' ? <span className={chipStyles.todo}>Paid · no door code</span>
        : request && actions ? <span className={chipStyles.ready}>Paid</span>
        : null;

    const hasDetails = kind !== 'airbnb';

    return (
        <li id={`stay-${booking.id}`} data-testid="booking-row">
            <div className="flex items-stretch">
                {/* Check-in day, easy to scan down the list */}
                <div className="flex w-14 shrink-0 flex-col items-center justify-center py-3 text-center sm:w-16">
                    <span className="text-xs font-semibold text-slate-500">{formatDay(startIso, 'EEE')}</span>
                    <span className="text-2xl font-extrabold leading-none text-ink">{formatDay(startIso, 'd')}</span>
                    <span className="text-xs font-semibold text-slate-500">{formatDay(startIso, 'MMM')}</span>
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
                        <span className="block text-sm text-slate-700">Checkout {formatDay(endIso, 'EEE d MMM')}</span>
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
                        <RequestDetails
                            request={request}
                            onCancel={actions && (() => actions.cancel(request))}
                            onChangeDates={actions && booking.start > today ? () => actions.changeDates(request) : undefined}
                        />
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
                            {actions && (
                                <button type="button" onClick={() => actions.remove(reservation!)} className="press inline-flex min-h-[44px] items-center justify-center rounded-xl border border-red-200 bg-white px-5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60">Cancel booking</button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </li>
    );
};

// Everything about a website booking as one list: guest, price, payment and door code
const RequestDetails: React.FC<{ request: SafeBookingRequest; onCancel?: () => void; onChangeDates?: () => void }> = ({ request, onCancel, onChangeDates }) => {
    const details: DetailRow[] = [
        {
            label: 'Dates',
            value: <>
                {dateRange(request.startDate, request.endDate)}
                {request.dateChanges.map((move) => (
                    <span key={move.changedAt} className="block font-normal text-slate-600">Moved {formatMoment(move.changedAt)}, was {dateRange(move.startDate, move.endDate)}</span>
                ))}
            </>,
            action: request.status === 'ACCEPTED' && onChangeDates && (
                <button type="button" onClick={onChangeDates} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Change dates</button>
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
                <BookingPaymentPanel request={request} details={details} onCancel={onCancel} />
            ) : (
                <DetailList rows={details} />
            )}
            <PracticeTick request={request} />
        </div>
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
