'use client';

import { useState } from 'react';

import type { MonthEarnings } from '../libs/earnings';
import { formatPounds } from '../libs/money';
import { change, sum } from '../libs/traffic';
import FigureTabs from './FigureTabs';
import { monthName, nightsOf, niceMax, percent, InsightsYear } from './figures';

interface InsightsChartProps {
    current: InsightsYear;
    previous: InsightsYear; // the year before, to compare with
    monthsDone: number; // full months so far; only these are compared, as the rest are still filling up
}

type FigureKey = 'revenue' | 'nights' | 'occupancy' | 'requests';

interface Figure {
    label: string;
    value: string; // the year's figure
    change: number | null;
    points?: boolean;
    format: (value: number) => string;
    max?: number; // top of the scale; worked out from the data when missing
    series: { label: string; color: string; values: number[] }[]; // January to December
    previous: number[];
}

// Bookings use the calendar's colours
const WEBSITE = 'bg-primary';
const DIRECT = 'bg-emerald-600';
const AIRBNB = 'bg-rose-500';

const wholePounds = (value: number) => formatPounds(Math.round(value));

function buildFigures({ earnings, requests }: InsightsYear, previous: InsightsYear, monthsDone: number): Record<FigureKey, Figure> {
    const { months, totals } = earnings;
    const before = previous.earnings.months;
    const soFar = <T,>(all: T[], amount: (month: T) => number) => sum(all.slice(0, monthsDone).map(amount));
    const occupancy = (all: MonthEarnings[]) => soFar(all, nightsOf) / (soFar(all, (m) => m.availableNights) || 1);
    return {
        revenue: {
            label: 'Revenue',
            value: wholePounds(totals.revenue.total),
            change: change(soFar(months, (m) => m.revenue.total), soFar(before, (m) => m.revenue.total)),
            format: wholePounds,
            series: [
                { label: 'Website', color: WEBSITE, values: months.map((m) => m.revenue.website) },
                { label: 'Booked directly', color: DIRECT, values: months.map((m) => m.revenue.manual) },
            ],
            previous: before.map((m) => m.revenue.total),
        },
        nights: {
            label: 'Nights',
            value: nightsOf(totals).toLocaleString('en-GB'),
            change: change(soFar(months, nightsOf), soFar(before, nightsOf)),
            format: String,
            series: [
                { label: 'Website', color: WEBSITE, values: months.map((m) => m.nights.website) },
                { label: 'Booked directly', color: DIRECT, values: months.map((m) => m.nights.manual) },
                { label: 'Airbnb', color: AIRBNB, values: months.map((m) => m.nights.airbnb) },
            ],
            previous: before.map(nightsOf),
        },
        occupancy: {
            label: 'Occupancy',
            value: percent(totals.occupancy),
            change: soFar(before, nightsOf) > 0 ? occupancy(months) - occupancy(before) : null,
            points: true,
            format: percent,
            max: 1,
            series: [{ label: 'Occupancy', color: WEBSITE, values: months.map((m) => m.occupancy) }],
            previous: before.map((m) => m.occupancy),
        },
        requests: {
            label: 'Requests',
            value: requests.totals.total.toLocaleString('en-GB'),
            change: change(soFar(requests.months, (m) => m.total), soFar(previous.requests.months, (m) => m.total)),
            format: String,
            series: [
                { label: 'Accepted', color: WEBSITE, values: requests.months.map((m) => m.accepted) },
                { label: 'Waiting', color: 'bg-gold', values: requests.months.map((m) => m.waiting) },
                { label: 'Not accepted', color: 'bg-slate-400', values: requests.months.map((m) => m.notAccepted) },
            ],
            previous: previous.requests.months.map((m) => m.total),
        },
    };
}

// One chart of the year, showing whichever figure is picked above it. Point
// at, tap or tab to a month to read its numbers.
const InsightsChart: React.FC<InsightsChartProps> = ({ current, previous, monthsDone }) => {
    const [picked, setPicked] = useState<FigureKey>('nights');
    const [active, setActive] = useState<number | null>(null);

    const figures = buildFigures(current, previous, monthsDone);
    const { series, format, max, previous: last } = figures[picked];
    const lastYear = previous.earnings.year;
    const totals = last.map((_, m) => series.reduce((all, s) => all + s.values[m], 0));
    const top = max ?? niceMax(Math.max(...totals, ...last));
    const hasLast = last.some((value) => value > 0);

    const legend = [
        ...(series.length > 1 ? series : []),
        ...(hasLast ? [{ label: `${lastYear} total`, color: 'bg-ink' }] : []),
    ];

    const readout = (month: number) => {
        const parts = series.filter((s) => s.values[month] > 0).map((s) => `${s.label.toLowerCase().replace('airbnb', 'Airbnb')} ${format(s.values[month])}`);
        return [
            series.length > 1 && parts.length > 0 ? ` (${parts.join(', ')})` : '',
            hasLast ? `, was ${format(last[month])} in ${lastYear}` : '',
        ].join('');
    };

    return (
        <section aria-label="The year by month">
            <FigureTabs figures={figures} picked={picked} onPick={(key) => { setPicked(key); setActive(null); }} />
            {monthsDone < 12 && Object.values(figures).some((figure) => figure.change !== null) && (
                <p className="mt-2 text-xs text-slate-600">
                    Changes compare {monthsDone === 1 ? 'January' : `January to ${monthName(monthsDone - 1, 'long')}`} with {lastYear}.
                </p>
            )}

            <div className="mt-5 flex min-h-[44px] flex-wrap content-start justify-between gap-x-6 gap-y-2">
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                    {legend.map((item) => (
                        <li key={item.label} className="flex items-center gap-1.5">
                            <span className={`w-2.5 ${item.color} ${item.color === 'bg-ink' ? 'h-[3px]' : 'h-2.5 rounded-sm'}`} aria-hidden="true" />
                            {item.label}
                        </li>
                    ))}
                </ul>
                <p className="min-h-[40px] w-full text-sm text-slate-700 sm:min-h-0 sm:w-auto" aria-live="polite">
                    {active === null ? 'Pick a month for its numbers' : (
                        <><strong className="text-ink">{monthName(active, 'long')}: {format(totals[active])}</strong>{readout(active)}</>
                    )}
                </p>
            </div>

            {/* Lifting a finger counts as leaving; keep what was tapped on screen */}
            <div className="relative mt-4 pl-14" onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}>
                <div className="relative h-[280px]">
                    {[1, 0.5, 0].map((share) => (
                        <div key={share} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }} aria-hidden="true">
                            <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-xs tabular-nums text-slate-600">{format(top * share)}</span>
                        </div>
                    ))}
                    <div className="absolute inset-0 flex">
                        {totals.map((total, m) => (
                            <button
                                key={m}
                                type="button"
                                aria-label={`${monthName(m, 'long')}: ${format(total)}`}
                                onPointerEnter={() => setActive(m)}
                                onFocus={() => setActive(m)}
                                onClick={() => setActive(m)}
                                className={`relative flex h-full flex-1 items-end justify-center rounded-t outline-none focus-visible:ring-2 focus-visible:ring-primary ${active === m ? 'bg-primary/5' : ''}`}
                            >
                                <span className="flex w-3/5 max-w-[32px] flex-col-reverse gap-0.5 overflow-hidden rounded-t" style={{ height: `${Math.min(1, total / top) * 100}%` }}>
                                    {series.map((s) => s.values[m] > 0 && (
                                        <span key={s.label} className={`min-h-px ${s.color}`} style={{ flex: `${(s.values[m] / total) * 100} 0 0%` }} />
                                    ))}
                                </span>
                                {last[m] > 0 && (
                                    <span
                                        className="absolute h-[3px] w-[86%] max-w-[44px] translate-y-1/2 bg-ink ring-[1.5px] ring-white"
                                        style={{ bottom: `${Math.min(1, last[m] / top) * 100}%` }}
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="flex pt-1.5 text-xs text-slate-600" aria-hidden="true">
                    {totals.map((_, m) => (
                        <span key={m} className="flex-1 text-center">
                            <span className="sm:hidden">{monthName(m, 'narrow')}</span>
                            <span className="hidden sm:inline">{monthName(m, 'short')}</span>
                        </span>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default InsightsChart;
