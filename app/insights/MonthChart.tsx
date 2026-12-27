'use client';

import { useState } from 'react';

export interface ChartSeries {
    label: string;
    color: string; // Tailwind background class
    values: number[]; // January to December
}

interface MonthChartProps {
    title: string;
    value: string; // the year's figure
    note: string;
    series: ChartSeries[];
    format: (value: number) => string;
    max?: number; // top of the scale; worked out from the data when missing
    detail?: (month: number) => string; // extra line in the pop-up
}

const month = (index: number, style: 'narrow' | 'short' | 'long') =>
    new Intl.DateTimeFormat('en-GB', { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, index, 1)));

// A round number at or above the largest value, so half of it is round too
export function niceMax(value: number): number {
    if (value <= 2) return 2;
    const size = 10 ** Math.floor(Math.log10(value));
    return [1, 1.2, 1.6, 2, 4, 6, 8, 10].map((step) => step * size).find((top) => top >= value)!;
}

// Columns for each month, stacked by series. Point at, tap or arrow through
// the months to read them.
const MonthChart: React.FC<MonthChartProps> = ({ title, value, note, series, format, max, detail }) => {
    const [active, setActive] = useState<number | null>(null);
    const totals = Array.from({ length: 12 }, (_, m) => series.reduce((sum, s) => sum + s.values[m], 0));
    const top = max ?? niceMax(Math.max(...totals));

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Escape') setActive(null);
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        setActive((current) => (current === null ? 0 : Math.min(11, Math.max(0, current + step))));
    };

    return (
        <section className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
            <p className="mt-0.5 text-2xl font-extrabold text-ink">{value}</p>
            <p className="text-sm text-slate-600">{note}</p>
            {series.length > 1 ? (
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                    {series.map((s) => (
                        <li key={s.label} className="flex items-center gap-1.5">
                            <span className={`h-2.5 w-2.5 rounded-sm ${s.color}`} aria-hidden="true" />
                            {s.label}
                        </li>
                    ))}
                </ul>
            ) : <div className="mt-2 hidden h-4 md:block" aria-hidden="true" />}

            <div
                className="relative mt-4 rounded-lg pl-14 outline-none focus-visible:ring-2 focus-visible:ring-primary"
                tabIndex={0}
                role="group"
                aria-label={`${title} by month. Use the left and right arrow keys to read each month.`}
                onKeyDown={onKeyDown}
                onBlur={() => setActive(null)}
                // Lifting a finger counts as leaving; keep what was tapped on screen
                onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
            >
                <div className="relative h-40">
                    {[1, 0.5, 0].map((share) => (
                        <div key={share} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }} aria-hidden="true">
                            <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-xs tabular-nums text-slate-600">{format(top * share)}</span>
                        </div>
                    ))}
                    <div className="absolute inset-0 flex">
                        {totals.map((total, m) => (
                            <div
                                key={m}
                                className={`flex h-full flex-1 items-end justify-center rounded-t ${active === m ? 'bg-primary/5' : ''}`}
                                onPointerEnter={() => setActive(m)}
                                onPointerDown={() => setActive(m)}
                            >
                                <div className="flex w-3/5 max-w-[24px] flex-col-reverse gap-0.5 overflow-hidden rounded-t" style={{ height: `${Math.min(1, total / top) * 100}%` }}>
                                    {series.map((s) => s.values[m] > 0 && (
                                        <div key={s.label} className={`min-h-px ${s.color}`} style={{ flex: `${(s.values[m] / total) * 100} 0 0%` }} />
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="flex pt-1.5 text-xs text-slate-600" aria-hidden="true">
                    {totals.map((_, m) => (
                        <span key={m} className="flex-1 text-center">
                            <span className="sm:hidden">{month(m, 'narrow')}</span>
                            <span className="hidden sm:inline">{month(m, 'short')}</span>
                        </span>
                    ))}
                </div>

                <div aria-live="polite">
                    {active !== null && (
                        <div
                            className="pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-[13rem] rounded-xl border border-line bg-white px-3 py-2 text-xs text-slate-700 shadow-lg"
                            style={active < 6
                                ? { left: `calc(3.5rem + (100% - 3.5rem) * ${active / 12})` }
                                : { right: `calc((100% - 3.5rem) * ${(11 - active) / 12})` }}
                        >
                            <p className="font-semibold text-ink">{month(active, 'long')}: {format(totals[active])}</p>
                            {series.length > 1 && series.map((s) => (
                                <p key={s.label} className="mt-0.5 flex items-center gap-1.5">
                                    <span className={`h-0.5 w-3 ${s.color}`} aria-hidden="true" />
                                    <span className="font-semibold text-ink">{format(s.values[active])}</span> {s.label}
                                </p>
                            ))}
                            {detail && <p className="mt-0.5">{detail(active)}</p>}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};

export default MonthChart;
