'use client';

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useRouter } from 'next/navigation';

import Button from './Button';
import { useConfirm } from '@/app/hooks/useConfirm';
import { collapseRow } from '@/app/libs/collapseRow';
import { describeSyncStatus, SyncTone } from '@/app/libs/calendarSyncStatus';

type Feed = {
    id: string;
    name: string;
    host: string;
    lastSyncAt: string | null;
    lastSyncSummary: string | null;
    lastSyncError: string | null;
    lastSyncErrorAt: string | null;
};

const TONE_TEXT: Record<SyncTone, string> = {
    off: 'text-slate-600',
    never: 'text-slate-600',
    ok: 'text-emerald-800',
    stale: 'text-amber-800',
    error: 'text-red-700',
};

const inputClass = 'w-full min-h-[44px] rounded-xl border border-field bg-white px-3 py-2 text-base outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:opacity-70';

const errorMessage = (error: unknown, fallback: string) =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

// Extra calendars to import from (#43), e.g. Booking.com or Vrbo
const CalendarFeedsManager: React.FC<{ listingId: string }> = ({ listingId }) => {
    const router = useRouter();
    const [feeds, setFeeds] = useState<Feed[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [busyId, setBusyId] = useState('');
    const { ask, popup } = useConfirm();
    const [name, setName] = useState('');
    const [url, setUrl] = useState('');
    const [adding, setAdding] = useState(false);

    const fetchFeeds = useCallback(
        () => axios.get<Feed[]>(`/api/listings/${listingId}/calendar-feeds`).then(({ data }) => data),
        [listingId]
    );

    useEffect(() => {
        let cancelled = false;
        fetchFeeds()
            .then((data) => !cancelled && setFeeds(data))
            .catch(() => toast.error("Couldn't load the other calendars"))
            .finally(() => !cancelled && setIsLoading(false));
        return () => { cancelled = true; };
    }, [fetchFeeds]);

    const reload = async () => setFeeds(await fetchFeeds());

    const add = async (event: React.FormEvent) => {
        event.preventDefault();
        setBusyId('new');
        try {
            const { data } = await axios.post<Feed>(`/api/listings/${listingId}/calendar-feeds`, { name, url });
            setName('');
            setUrl('');
            setAdding(false);
            toast.success(`${data.name} connected. Syncing now…`);
            await sync(data, true);
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't connect that calendar"));
        } finally {
            setBusyId('');
        }
    };

    const sync = async (feed: Feed, quiet = false) => {
        setBusyId(feed.id);
        try {
            const { data } = await axios.post(`/api/listings/${listingId}/calendar-feeds/${feed.id}/sync`);
            const r = data.result;
            toast.success(`${feed.name} synced: ${r.created} new, ${r.updated} changed, ${r.deleted} removed`);
        } catch (error) {
            if (!quiet) toast.error(errorMessage(error, `Couldn't sync ${feed.name}`));
            else toast.error(`${feed.name} is connected but the first sync failed: ${errorMessage(error, 'unknown error')}`);
        } finally {
            setBusyId('');
            await reload().catch(() => {});
            router.refresh();
        }
    };

    const remove = async (feed: Feed, row: HTMLElement | null) => {
        if (!await ask({
            title: `Disconnect ${feed.name}?`,
            body: 'Its imported bookings are removed and those dates open up again here.',
            action: 'Disconnect',
            keep: 'Keep it',
        })) return;
        setBusyId(feed.id);
        try {
            const { data } = await axios.delete(`/api/listings/${listingId}/calendar-feeds/${feed.id}`);
            toast.success(`${feed.name} disconnected (${data.reservationsRemoved} imported booking${data.reservationsRemoved === 1 ? '' : 's'} removed)`);
            await collapseRow(row);
            setFeeds((current) => current.filter((f) => f.id !== feed.id));
            router.refresh();
        } catch (error) {
            toast.error(errorMessage(error, "Couldn't disconnect that calendar"));
        } finally {
            setBusyId('');
        }
    };

    const smallButton = 'press min-h-[40px] rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink transition hover:bg-band disabled:opacity-60';

    return (
        <div className="space-y-3">
            <div>
                <h3 className="mb-1 text-lg font-bold text-ink">Other calendars</h3>
                <p className="text-sm text-slate-600">
                    Listed on Booking.com or Vrbo too? Connect their calendars here so those bookings block dates on this website as well.
                </p>
            </div>

            {isLoading ? (
                <p className="text-sm text-slate-600">Loading…</p>
            ) : feeds.length > 0 && (
                <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                    {feeds.map((feed) => {
                        const status = describeSyncStatus({
                            icsUrl: feed.host,
                            lastIcsSyncAt: feed.lastSyncAt,
                            lastIcsSyncSummary: feed.lastSyncSummary,
                            lastIcsSyncError: feed.lastSyncError,
                            lastIcsSyncErrorAt: feed.lastSyncErrorAt,
                        });
                        return (
                            <li key={feed.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                    <p className="font-semibold text-ink">{feed.name} <span className="font-normal text-slate-500">· {feed.host}</span></p>
                                    <p className={`text-sm ${TONE_TEXT[status.tone]}`}>{status.detail}</p>
                                </div>
                                <div className="flex shrink-0 gap-2">
                                    <button type="button" className={smallButton} disabled={!!busyId} onClick={() => sync(feed)}>
                                        {busyId === feed.id ? 'Working…' : 'Sync now'}
                                    </button>
                                    <button type="button" className={`${smallButton} text-red-700`} disabled={!!busyId} onClick={(e) => remove(feed, e.currentTarget.closest('li'))}>
                                        Disconnect
                                    </button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}

            {adding ? (
                <form onSubmit={add} className="space-y-3">
                    <label className="block text-sm">
                        <span className="mb-1 block font-semibold text-ink">Name</span>
                        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Booking.com" maxLength={40} required className={inputClass} />
                    </label>
                    <label className="block text-sm">
                        <span className="mb-1 block font-semibold text-ink">Calendar link (.ics)</span>
                        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" required className={inputClass} />
                    </label>
                    <div className="flex gap-2">
                        <Button small type="submit" label={busyId === 'new' ? 'Connecting…' : 'Connect calendar'} disabled={!!busyId} />
                        <Button small outline label="Cancel" onClick={() => setAdding(false)} disabled={!!busyId} />
                    </div>
                </form>
            ) : (
                <button type="button" className={smallButton} onClick={() => setAdding(true)} disabled={isLoading}>
                    Add another calendar
                </button>
            )}
            {popup}
        </div>
    );
};

export default CalendarFeedsManager;
