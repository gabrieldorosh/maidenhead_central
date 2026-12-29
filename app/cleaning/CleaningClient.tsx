'use client';

import axios from 'axios';
import { format } from 'date-fns';
import { useState } from 'react';
import { toast } from 'react-hot-toast';

import Container from '../components/Container';
import SlidingMark from '../components/SlidingMark';
import PageHeader from '../components/account/PageHeader';
import { payForClean, readCleanerPay } from '../libs/cleanerPay';
import { formatPounds, roundMoney } from '../libs/money';
import { statusChip } from '../libs/statusChip';
import type { AllocatedTurnover } from '../libs/cleaningSchedule.server';

const formatKey = (dateKey: string) => format(new Date(`${dateKey}T12:00:00`), 'EEE d MMM');
const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

const inputClass = 'w-full min-h-[44px] rounded-xl border border-field bg-white px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const PERIODS = [
    { days: 7, label: 'Next 7 days' },
    { days: 14, label: 'Next 2 weeks' },
    { days: 31, label: 'Next month' },
    { days: 60, label: 'Next 2 months' },
];

// "60" or "47.50", for the pay box
const payText = (pay: number | null) => (pay === null ? '' : formatPounds(pay).slice(1));

interface CleaningClientProps {
    upcoming: AllocatedTurnover[];
    past: AllocatedTurnover[]; // hosts only, newest first
    ownPay: Record<string, number>; // pay set on single cleans, by key; hosts only
    listingTitles: Record<string, string>;
    cleaners: { id: string; name: string; pay: number | null; left: boolean }[];
    isAdmin: boolean;
    currentUserId: string;
    days: number;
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
// during long stays. Admins pick a cleaner for each clean, set its pay, leave
// notes and email cleaners their cleans; cleaners see theirs, without the pay.
const CleaningClient: React.FC<CleaningClientProps> = ({ upcoming, past, ownPay: initialPay, listingTitles, cleaners: people, isAdmin, currentUserId, days }) => {
    const [cleans, setCleans] = useState({ upcoming, past });
    const [ownPay, setOwnPay] = useState<Record<string, number | null>>(initialPay);
    const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
    const turnovers = cleans[view];
    const cleaners = people.filter((p) => !p.left);
    const [savingKey, setSavingKey] = useState('');
    const [sendTo, setSendTo] = useState(cleaners[0]?.id ?? '');
    const [sendDays, setSendDays] = useState(7);
    const [sending, setSending] = useState(false);

    const cleanerName = (id: string | null) => people.find((c) => c.id === id)?.name;
    const payFor = (t: AllocatedTurnover) =>
        payForClean(t.cleanerId, ownPay[t.key], people.find((c) => c.id === t.cleanerId)?.pay);

    const allocate = async (t: AllocatedTurnover, changes: { cleanerId?: string | null; note?: string | null; pay?: number | null }) => {
        const { pay, ...rest } = changes;
        const next = { cleanerId: t.cleanerId, note: t.note, ...rest };
        setSavingKey(t.key);
        try {
            const { data } = await axios.put<{ pay: number | null }>('/api/cleaning/assignments', { listingId: t.listingId, date: t.checkOut, kind: t.kind, ...next, pay });
            const update = (all: AllocatedTurnover[]) => all.map((x) => (x.key === t.key ? { ...x, ...next } : x));
            setCleans((c) => ({ upcoming: update(c.upcoming), past: update(c.past) }));
            setOwnPay((all) => ({ ...all, [t.key]: data.pay }));
            toast.success(changes.cleanerId !== undefined ? 'Cleaner allocated' : pay !== undefined ? 'Pay saved' : 'Note saved');
            return true;
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't save. Try again."));
            return false;
        } finally {
            setSavingKey('');
        }
    };

    // Saves the pay typed for one clean. Empty goes back to the cleaner's usual pay.
    const savePay = async (t: AllocatedTurnover, input: HTMLInputElement) => {
        const before = payText(payFor(t));
        if (input.value.trim() === before) return;
        const pay = readCleanerPay(input.value.trim());
        if (pay === undefined) toast.error('Enter the pay in pounds, for example 60 or 47.50');
        const saved = pay !== undefined && await allocate(t, { pay });
        const usual = people.find((c) => c.id === t.cleanerId)?.pay ?? null;
        input.value = saved ? payText(pay ?? usual) : before;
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

    const payByCleaner = people
        .map((c) => ({ name: c.name, pays: turnovers.filter((t) => t.cleanerId === c.id).map(payFor).filter((p) => p !== null) }))
        .filter((c) => c.pays.length > 0)
        .map((c) => ({ name: c.name, total: roundMoney(c.pays.reduce((sum, p) => sum + p, 0)) }));
    const totalPay = roundMoney(payByCleaner.reduce((sum, c) => sum + c.total, 0));

    const unallocated = turnovers.filter((t) => !t.cleanerId).length;

    return (
        <Container>
            <PageHeader
                title="Cleaning schedule"
                subtitle={`The ${view === 'past' ? 'last' : 'next'} ${days} days of cleans.`}
            />

            {isAdmin && (
                <div role="tablist" aria-label="Cleans" className="group relative mb-6 flex gap-6 border-b border-line">
                    {(['upcoming', 'past'] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            role="tab"
                            aria-selected={view === tab}
                            onClick={() => setView(tab)}
                            className={`-mb-px min-h-[44px] shrink-0 border-b-2 text-sm font-semibold transition-[color] ${view === tab ? 'border-primary text-primary group-data-[sliding]:border-transparent' : 'border-transparent text-slate-600 hover:text-ink'}`}
                        >
                            {tab === 'upcoming' ? 'Upcoming' : 'Past'}
                        </button>
                    ))}
                    <SlidingMark className="-bottom-px h-0.5 bg-primary" />
                </div>
            )}

            <div className="flex divide-x divide-line">
                <div className="pr-6">
                    <p className="text-sm text-slate-600">Cleans</p>
                    <p className="text-2xl font-extrabold text-ink">{turnovers.length}</p>
                </div>
                {isAdmin && (
                    <div className="px-6">
                        <p className="text-sm text-slate-600">Not allocated</p>
                        <p className={`text-2xl font-extrabold ${unallocated ? 'text-amber-700' : 'text-ink'}`}>{unallocated}</p>
                    </div>
                )}
                {isAdmin && (
                    <div className="min-w-0 pl-6" data-testid="cleaner-pay-total">
                        <p className="text-sm text-slate-600">Cleaner pay</p>
                        <p className="text-2xl font-extrabold text-ink">{formatPounds(totalPay)}</p>
                    </div>
                )}
            </div>
            {payByCleaner.length > 1 && (
                <p className="mt-2 text-sm text-slate-600">{payByCleaner.map((c) => `${c.name} ${formatPounds(c.total)}`).join(' · ')}</p>
            )}

            {isAdmin && view === 'upcoming' && (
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
                        className="press min-h-[44px] rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-deep disabled:opacity-50"
                    >
                        {sending ? 'Sending…' : 'Email their cleans'}
                    </button>
                </form>
            )}

            <div className="mt-6 flex flex-col gap-3">
                {turnovers.length === 0 && (
                    <p className="py-10 text-center text-slate-600">No cleans in the {view === 'past' ? 'last' : 'next'} {days} days.</p>
                )}
                {turnovers.map((t) => (
                    <div key={t.key} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4" data-testid="clean-row">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
                            <div className="font-bold text-primary sm:w-36">{formatKey(t.checkOut)}</div>
                            <div className="flex-1">
                                <div className="font-bold text-ink">{listingTitles[t.listingId] ?? 'Property'}</div>
                                <div className="text-sm text-slate-600">{describeNext(t)}</div>
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1">
                                {t.kind === 'refresh' && (
                                    <span className={`${statusChip} text-primary`}>Refresh</span>
                                )}
                                {t.sameDay && (
                                    <span className={`${statusChip} text-amber-700`}>Same-day turnover</span>
                                )}
                                {!isAdmin && (
                                    <span className="text-sm text-slate-600">
                                        {t.cleanerId === currentUserId ? 'Yours' : 'Not allocated yet'}
                                    </span>
                                )}
                            </div>
                        </div>

                        {isAdmin ? (
                            <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] sm:grid-cols-[minmax(0,14rem)_6.5rem_minmax(0,1fr)_auto] gap-3 sm:items-end">
                                <label className="block text-sm">
                                    <span className="mb-1 block font-semibold text-ink">Cleaner</span>
                                    <select
                                        value={t.cleanerId ?? ''}
                                        onChange={(e) => allocate(t, { cleanerId: e.target.value || null })}
                                        disabled={savingKey === t.key}
                                        className={inputClass}
                                    >
                                        <option value="">Not allocated</option>
                                        {people.filter((c) => !c.left || c.id === t.cleanerId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                    </select>
                                </label>
                                <label className="block text-sm">
                                    <span className="mb-1 block font-semibold text-ink">Pay (£)</span>
                                    <input
                                        // Starts again when someone else gets the clean, with their pay
                                        key={t.cleanerId}
                                        defaultValue={payText(payFor(t))}
                                        inputMode="decimal"
                                        autoComplete="off"
                                        onBlur={(e) => savePay(t, e.target)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                        disabled={!t.cleanerId || savingKey === t.key}
                                        className={inputClass}
                                    />
                                </label>
                                <label className="col-span-2 block text-sm sm:col-span-1">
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
                                {view === 'upcoming' && <button
                                    type="button"
                                    disabled={!t.cleanerId || sending}
                                    onClick={() => t.cleanerId && send({ cleanerId: t.cleanerId, key: t.key })}
                                    title={t.cleanerId ? `Email this clean to ${cleanerName(t.cleanerId)}` : 'Allocate a cleaner first'}
                                    className="press col-span-2 min-h-[44px] rounded-xl border border-line px-4 text-sm font-semibold text-ink transition hover:bg-band disabled:opacity-50 sm:col-span-1"
                                >
                                    Email this clean
                                </button>}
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
