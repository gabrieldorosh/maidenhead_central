'use client';

import { formatPounds } from '@/app/libs/money';
import { format } from 'date-fns';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import type { Turnover } from '../libs/cleaningSchedule';

const formatKey = (dateKey: string) => format(new Date(`${dateKey}T12:00:00`), 'EEE d MMM');

interface CleaningClientProps {
    turnovers: Turnover[];
    listingTitles: Record<string, string>;
    fee: { amount: number; isPlaceholder: boolean };
    daysAhead: number;
}

const CleaningClient: React.FC<CleaningClientProps> = ({ turnovers, listingTitles, fee, daysAhead }) => {
    const total = turnovers.length * fee.amount;

    return (
        <Container>
            <PageHeader
                title="Cleaning schedule"
                subtitle={`A clean after each guest checks out, for the next ${daysAhead} days.`}
            />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-band p-4">
                        <p className="text-sm text-slate-600">Cleans</p>
                        <p className="text-2xl font-extrabold text-ink">{turnovers.length}</p>
                    </div>
                    <div className="rounded-2xl bg-band p-4">
                        <p className="text-sm text-slate-600">Pay per clean</p>
                        <p className="text-2xl font-extrabold text-ink">{formatPounds(fee.amount)}</p>
                        {fee.isPlaceholder && <p className="text-sm text-amber-800">Placeholder, to be confirmed</p>}
                    </div>
                    <div className="rounded-2xl bg-band p-4">
                        <p className="text-sm text-slate-600">Estimated total</p>
                        <p className="text-2xl font-extrabold text-primary">{formatPounds(total)}</p>
                    </div>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                    {turnovers.length === 0 && (
                        <p className="text-slate-600 py-10 text-center">No check-outs in the next {daysAhead} days.</p>
                    )}
                    {turnovers.map((t) => (
                        <div
                            key={`${t.listingId}-${t.checkOut}`}
                            className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-4 sm:flex-row sm:items-center sm:gap-6"
                        >
                            <div className="font-bold text-primary sm:w-36">{formatKey(t.checkOut)}</div>
                            <div className="flex-1">
                                <div className="font-bold text-ink">{listingTitles[t.listingId] ?? 'Property'}</div>
                                <div className="text-sm text-slate-600">
                                    {t.sameDay
                                        ? 'Next guests arrive the same day'
                                        : t.nextCheckIn
                                            ? `Next guests arrive ${formatKey(t.nextCheckIn)}`
                                            : 'No next booking yet'}
                                </div>
                            </div>
                            {t.sameDay && (
                                <span className="self-start sm:self-center text-xs px-2 py-0.5 rounded-full border bg-amber-50 text-amber-700 border-amber-200">
                                    Same-day turnover
                                </span>
                            )}
                        </div>
                    ))}
                </div>
        </Container>
    );
};

export default CleaningClient;
