'use client';

import { format } from 'date-fns';

import Container from '../components/Container';
import Heading from '../components/Heading';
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
            <section className="mt-4 surface-card p-6 md:mt-6 md:p-8">
                <Heading level={1}
                    title="Cleaning schedule"
                    subtitle={`Cleans after each check-out over the next ${daysAhead} days`}
                />

                <div className="mt-6 p-4 rounded-xl bg-neutral-50 text-sm flex flex-wrap gap-x-8 gap-y-2">
                    <div>
                        <span className="text-neutral-500">Cleans: </span>
                        <span className="font-semibold">{turnovers.length}</span>
                    </div>
                    <div>
                        <span className="text-neutral-500">Pay per clean: </span>
                        <span className="font-semibold">£{fee.amount}</span>
                        {fee.isPlaceholder && <span className="text-amber-700"> (placeholder, to be confirmed)</span>}
                    </div>
                    <div>
                        <span className="text-neutral-500">Estimated total: </span>
                        <span className="font-semibold">£{total}</span>
                    </div>
                </div>

                <div className="mt-6 mb-16 flex flex-col gap-3">
                    {turnovers.length === 0 && (
                        <p className="text-neutral-500 py-10 text-center">No check-outs in the next {daysAhead} days.</p>
                    )}
                    {turnovers.map((t) => (
                        <div
                            key={`${t.listingId}-${t.checkOut}`}
                            className="border border-neutral-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6"
                        >
                            <div className="sm:w-32 font-semibold">{formatKey(t.checkOut)}</div>
                            <div className="flex-1">
                                <div className="font-medium">{listingTitles[t.listingId] ?? 'Property'}</div>
                                <div className="text-sm text-neutral-500">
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
            </section>
        </Container>
    );
};

export default CleaningClient;
