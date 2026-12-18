'use client';

import axios from 'axios';
import { format } from 'date-fns';
import { useState } from 'react';
import { toast } from 'react-hot-toast';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import type { AllocatedTurnover } from '../libs/cleaningSchedule.server';

const formatKey = (dateKey: string) => format(new Date(`${dateKey}T12:00:00`), 'EEE d MMM');
const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

const inputClass = 'w-full min-h-[44px] rounded-xl border border-line bg-white px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const PERIODS = [
    { days: 7, label: 'Next 7 days' },
    { days: 14, label: 'Next 2 weeks' },
    { days: 31, label: 'Next month' },
    { days: 60, label: 'Next 2 months' },
];

interface CleaningClientProps {
    turnovers: AllocatedTurnover[];
    listingTitles: Record<string, string>;
    cleaners: { id: string; name: string }[];
    isAdmin: boolean;
    currentUserId: string;
    daysAhead: number;
}

const describeNext = (t: AllocatedTurnover) =>
    t.kind === 'refresh'
        ? 'Refresh clean: guests are staying'
        : t.sameDay
            ? 'Next guests arrive the same day'
            : t.nextCheckIn
                ? `Next guests arrive ${formatKey(t.nextCheckIn)}`
                : 'No next booking yet';

// Cleans for the next weeks: after each check-out, and a refresh every 7 days
// during long stays. Admins pick a cleaner for each clean, leave notes and
// email cleaners their cleans; cleaners see theirs.
const CleaningClient: React.FC<CleaningClientProps> = ({ turnovers: initial, listingTitles, cleaners, isAdmin, currentUserId, daysAhead }) => {
    const [turnovers, setTurnovers] = useState(initial);
    const [savingKey, setSavingKey] = useState('');
    const [sendTo, setSendTo] = useState(cleaners[0]?.id ?? '');
    const [sendDays, setSendDays] = useState(7);
    const [sending, setSending] = useState(false);

    const cleanerName = (id: string | null) => cleaners.find((c) => c.id === id)?.name;

    const allocate = async (t: AllocatedTurnover, changes: { cleanerId?: string | null; note?: string | null }) => {
        const next = { cleanerId: t.cleanerId, note: t.note, ...changes };
        setSavingKey(t.key);
        try {
            await axios.put('/api/cleaning/assignments', { listingId: t.listingId, date: t.checkOut, kind: t.kind, ...next });
            setTurnovers((all) => all.map((x) => (x.key === t.key ? { ...x, ...next } : x)));
            toast.success(changes.cleanerId !== undefined ? 'Cleaner allocated' : 'Note saved');
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save. Try again."));
        } finally {
            setSavingKey('');
        }
    };

    const send = async (payload: { cleanerId: string; days?: number; key?: string }) => {
        setSending(true);
        try {
            const { data } = await axios.post<{ sent: number }>('/api/cleaning/send', payload);
            toast.success(payload.key ? 'Clean emailed' : `Schedule emailed (${data.sent} clean${data.sent === 1 ? '' : 's'})`);
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't send the email. Try again."));
        } finally {
            setSending(false);
        }
    };

    const unallocated = turnovers.filter((t) => !t.cleanerId).length;

    return (
        <Container>
            <PageHeader
                title="Cleaning schedule"
                subtitle={`A clean after each guest checks out, and a refresh every 7 days during longer stays, for the next ${daysAhead} days.`}
            />

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-band p-4">
                    <p className="text-sm text-slate-600">Cleans</p>
                    <p className="text-2xl font-extrabold text-ink">{turnovers.length}</p>
                </div>
                {isAdmin && (
                    <div className="rounded-2xl bg-band p-4">
                        <p className="text-sm text-slate-600">Not allocated</p>
                        <p className={`text-2xl font-extrabold ${unallocated ? 'text-amber-700' : 'text-ink'}`}>{unallocated}</p>
                    </div>
                )}
            </div>

            {isAdmin && (
                <form
                    className="mt-6 flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-end"
                    aria-label="Send a cleaner their schedule"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (sendTo) send({ cleanerId: sendTo, days: sendDays });
                    }}
                >
                    <label className="block flex-1 text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Send schedule to</span>
                        <select value={sendTo} onChange={(e) => setSendTo(e.target.value)} className={inputClass} disabled={!cleaners.length}>
                            {cleaners.length === 0 && <option value="">Add cleaners on the Team page first</option>}
                            {cleaners.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </label>
                    <label className="block flex-1 text-sm">
                        <span className="mb-1.5 block font-semibold text-ink">Period</span>
                        <select value={sendDays} onChange={(e) => setSendDays(Number(e.target.value))} className={inputClass}>
                            {PERIODS.map((p) => <option key={p.days} value={p.days}>{p.label}</option>)}
                        </select>
                    </label>
                    <button
                        type="submit"
                        disabled={sending || !sendTo}
                        className="min-h-[44px] rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-50"
                    >
                        {sending ? 'Sending…' : 'Email their cleans'}
                    </button>
                </form>
            )}

            <div className="mt-6 flex flex-col gap-3">
                {turnovers.length === 0 && (
                    <p className="py-10 text-center text-slate-600">No cleans in the next {daysAhead} days.</p>
                )}
                {turnovers.map((t) => (
                    <div key={t.key} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4" data-testid="clean-row">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
                            <div className="font-bold text-primary sm:w-36">{formatKey(t.checkOut)}</div>
                            <div className="flex-1">
                                <div className="font-bold text-ink">{listingTitles[t.listingId] ?? 'Property'}</div>
                                <div className="text-sm text-slate-600">{describeNext(t)}</div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {t.kind === 'refresh' && (
                                    <span className="rounded-full border border-primary/30 bg-band px-2 py-0.5 text-xs font-semibold text-primary">Refresh</span>
                                )}
                                {t.sameDay && (
                                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs text-amber-700">Same-day turnover</span>
                                )}
                                {!isAdmin && (
                                    <span className="text-sm text-slate-600">
                                        {t.cleanerId === currentUserId ? 'Yours' : 'Not allocated yet'}
                                    </span>
                                )}
                            </div>
                        </div>

                        {isAdmin ? (
                            <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-end">
                                <label className="block text-sm">
                                    <span className="mb-1 block font-semibold text-ink">Cleaner</span>
                                    <select
                                        value={t.cleanerId ?? ''}
                                        onChange={(e) => allocate(t, { cleanerId: e.target.value || null })}
                                        disabled={savingKey === t.key}
                                        className={inputClass}
                                    >
                                        <option value="">Not allocated</option>
                                        {cleaners.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </label>
                                <label className="block text-sm">
                                    <span className="mb-1 block font-semibold text-ink">Notes for the cleaner</span>
                                    <input
                                        defaultValue={t.note ?? ''}
                                        maxLength={1000}
                                        placeholder="e.g. Extra bed made up, cot in the main bedroom"
                                        onBlur={(e) => {
                                            const note = e.target.value.trim() || null;
                                            if (note !== t.note) allocate(t, { note });
                                        }}
                                        disabled={savingKey === t.key}
                                        className={inputClass}
                                    />
                                </label>
                                <button
                                    type="button"
                                    disabled={!t.cleanerId || sending}
                                    onClick={() => t.cleanerId && send({ cleanerId: t.cleanerId, key: t.key })}
                                    title={t.cleanerId ? `Email this clean to ${cleanerName(t.cleanerId)}` : 'Allocate a cleaner first'}
                                    className="min-h-[44px] rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-band disabled:opacity-50"
                                >
                                    Email this clean
                                </button>
                            </div>
                        ) : (
                            t.note && <p className="rounded-xl bg-band px-3 py-2 text-sm text-ink">Note: {t.note}</p>
                        )}
                    </div>
                ))}
            </div>
        </Container>
    );
};

export default CleaningClient;
