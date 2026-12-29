'use client';

import axios from 'axios';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';

import type { SafeBookingRequest } from '@/app/actions/getBookingRequests';
import Modal from '@/app/components/modals/Modal';
import { stayDayKey, ukToday } from '@/app/libs/hostBookings';
import { formatPounds } from '@/app/libs/money';

interface Outcome {
    nights: number;
    newPrice: number;
    totalPrice: number;
    alreadyPaid: number;
    due: number;
    refund: number;
    maxRefundPercent: 0 | 50 | 100;
    late: boolean;
    movedBefore: boolean;
}

const field = 'min-h-[44px] w-full rounded-xl border border-field px-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary/15';
const nextDay = (day: string) => new Date(Date.parse(day) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

const errorOf = (error: unknown) => (axios.isAxiosError<{ error?: string; code?: string }>(error) ? error.response?.data : undefined);

// Moves an accepted booking to other dates. The price and whether the dates
// are free come from the server as the dates are picked.
const ChangeDatesModal: React.FC<{ request: SafeBookingRequest; today: string; onClose: () => void }> = ({ request, today, onClose }) => {
    const router = useRouter();
    const [startDate, setStartDate] = useState(stayDayKey(request.startDate));
    const [endDate, setEndDate] = useState(stayDayKey(request.endDate));
    const [askedOn, setAskedOn] = useState(today);
    const [message, setMessage] = useState('');
    const [checked, setChecked] = useState<{ key: string; outcome?: Outcome; error?: string } | null>(null);
    const [uncheckedFor, setUncheckedFor] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const url = `/api/booking-requests/${request.id}/dates`;
    const key = `${startDate} ${endDate} ${askedOn}`;
    const changed = startDate !== stayDayKey(request.startDate) || endDate !== stayDayKey(request.endDate);
    const complete = changed && !!startDate && !!endDate && !!askedOn;

    useEffect(() => {
        if (!complete) return;
        const stop = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const { data } = await axios.post<Outcome>(url, { startDate, endDate, askedOn, preview: true }, { signal: stop.signal });
                setChecked({ key, outcome: data });
            } catch (error) {
                if (!axios.isCancel(error)) setChecked({ key, error: errorOf(error)?.error || 'Could not check these dates' });
            }
        }, 300);
        return () => {
            clearTimeout(timer);
            stop.abort();
        };
    }, [complete, url, startDate, endDate, askedOn, key]);

    const current = complete && checked?.key === key ? checked : null;
    const outcome = current?.outcome;
    const calendarUnchecked = uncheckedFor === key;

    const save = async () => {
        if (!outcome) {
            if (!changed) toast.error('Pick the new dates first');
            return;
        }
        setIsSaving(true);
        try {
            const { data } = await axios.post<Outcome & { emailSent: boolean }>(url, {
                startDate, endDate, askedOn, message: message || undefined, ...(calendarUnchecked ? { skipCalendarCheck: true } : {}),
            });
            toast.success(data.refund > 0 ? `Dates changed. Pay back ${formatPounds(data.refund)}${request.refundInSumUp ? ' in SumUp' : ''}.` : 'Dates changed', data.refund > 0 ? { duration: 10000 } : undefined);
            if (!data.emailSent) toast.error('The guest email could not be sent. Please contact the guest directly.');
            onClose();
            router.refresh();
        } catch (error) {
            const data = errorOf(error);
            if (data?.code === 'calendar-unchecked') setUncheckedFor(key);
            else toast.error(data?.error || 'Something went wrong');
        } finally {
            setIsSaving(false);
        }
    };

    const money = outcome && (
        outcome.refund > 0 ? <>Refund to pay: <strong>{formatPounds(outcome.refund)}</strong>.{request.refundInSumUp && ' They paid by card, so refund it in SumUp.'}</>
        : outcome.due > 0 ? <>The guest will be asked to pay <strong>{formatPounds(outcome.due)}</strong>{outcome.alreadyPaid > 0 && ' more'}.</>
        : outcome.newPrice < outcome.totalPrice ? <>Nothing to pay or refund. The new dates cost less, but it&apos;s too late for a full refund, so the price stays the same.</>
        : <>Nothing to pay or refund.</>
    );

    return (
        <Modal
            isOpen
            onClose={onClose}
            onSubmit={save}
            title="Change dates"
            actionLabel={isSaving ? 'Saving…' : calendarUnchecked ? 'Change anyway' : 'Change dates'}
            secondaryAction={() => { if (!isSaving) onClose(); }}
            secondaryActionLabel="Back"
            disabled={isSaving}
            body={
                <div className="flex flex-col gap-5">
                    <div>
                        <p className="text-xl font-bold text-ink">{request.guestName}</p>
                        <p className="text-slate-600">{request.listing.title}. The guest will get an email with the new dates.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                        <label className="text-sm font-semibold text-ink">
                            <span className="mb-1.5 block">New check-in</span>
                            <input
                                type="date"
                                value={startDate}
                                min={today}
                                onChange={(event) => {
                                    const start = event.target.value;
                                    // Keep the length of the stay when check-in moves
                                    if (start && startDate && endDate > startDate) {
                                        setEndDate(new Date(Date.parse(start) + Date.parse(endDate) - Date.parse(startDate)).toISOString().slice(0, 10));
                                    }
                                    if (start) setStartDate(start);
                                }}
                                disabled={isSaving}
                                className={field}
                            />
                        </label>
                        <label className="text-sm font-semibold text-ink">
                            <span className="mb-1.5 block">New check-out</span>
                            <input type="date" value={endDate} min={startDate ? nextDay(startDate) : today} onChange={(event) => setEndDate(event.target.value)} disabled={isSaving} className={field} />
                        </label>
                    </div>
                    <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
                        Day they asked
                        <input
                            type="date"
                            value={askedOn}
                            min={ukToday(new Date(request.createdAt))}
                            max={today}
                            onChange={(event) => setAskedOn(event.target.value)}
                            disabled={isSaving}
                            className={`${field} !w-auto`}
                        />
                    </label>

                    <div aria-live="polite" className="flex flex-col gap-3 text-sm">
                        {complete && !current && <p className="text-slate-600">Checking these dates…</p>}
                        {current?.error && <p className="font-medium text-rose-700">{current.error}</p>}
                        {outcome && (
                            <div className="rounded-2xl bg-band p-4 text-slate-700" data-testid="date-change-price">
                                <p>{outcome.nights} night{outcome.nights === 1 ? '' : 's'} at today&apos;s price: <strong className="text-ink">{formatPounds(outcome.newPrice)}</strong> (was {formatPounds(request.totalPrice)})</p>
                                <p className="mt-1">{money}</p>
                            </div>
                        )}
                        {outcome && (outcome.late || outcome.movedBefore) && (
                            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                                {outcome.movedBefore ? 'This stay has already been moved once' : 'They asked less than 1 month before check-in'}, so you don&apos;t have to agree.
                            </p>
                        )}
                        {calendarUnchecked && (
                            <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                                We couldn&apos;t check the Airbnb calendar just now. Look on Airbnb that the new dates are still free before you change them.
                            </p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="dateChangeMessage" className="mb-1.5 block text-sm font-semibold text-ink">
                            Message to the guest <span className="font-normal text-slate-500">(optional)</span>
                        </label>
                        <textarea
                            id="dateChangeMessage"
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                            disabled={isSaving}
                            rows={3}
                            maxLength={2000}
                            className="w-full resize-none rounded-xl border border-field p-3 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70"
                        />
                    </div>
                </div>
            }
        />
    );
};

export default ChangeDatesModal;
