'use client';

import { useId, useState } from 'react';

import { dateName, niceMax } from './figures';

interface TrendChartProps {
    label: string; // e.g. "Visitors"
    keys: string[]; // days or months, oldest first
    values: number[];
    before: number[] | null; // the same number just before, to compare with
    beforeLabel: string; // e.g. "30 days before"
    format: (value: number) => string;
    trend?: { values: number[]; before: number[] | null }; // 7-day averages, which take over as the main lines
    isShare?: boolean; // values are 0 to 1, shown as percentages
}

// A line over time, and the same stretch of time earlier. Single days jump about,
// so over a longer period the week's average is the line and the days sit behind
// it. Point at it, drag along it or use the arrow keys to read a day.
const TrendChart: React.FC<TrendChartProps> = ({ label, keys, values, before, beforeLabel, format, trend, isShare }) => {
    const [active, setActive] = useState<number | null>(null);
    const hint = useId();
    const last = keys.length - 1;
    const most = Math.max(...values, ...(before ?? []));
    const top = isShare ? Math.min(1, niceMax(most * 100) / 100) : niceMax(most);
    const x = (i: number) => (i / last) * 100;
    const line = (points: number[]) => points.map((value, i) => `${i ? 'L' : 'M'}${x(i)},${100 - (value / top) * 100}`).join('');
    const marks = [0, 1, 2, 3].map((n) => Math.round((n / 3) * last));
    const earlier = trend ? trend.before : before;
    const hasBefore = !!earlier?.some((value) => value > 0);
    const main = trend?.values ?? values;
    const name = keys[0].length === 7 ? 'month' : 'day';

    const point = (event: React.PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        setActive(Math.min(last, Math.max(0, Math.round(((event.clientX - box.left) / box.width) * last))));
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        setActive((current) => (current === null ? last : Math.min(last, Math.max(0, current + step))));
    };

    return (
        <div>
            <div className="mt-5 flex min-h-[44px] flex-wrap content-start justify-between gap-x-6 gap-y-2">
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                    <li className="flex items-center gap-1.5"><span className="h-[3px] w-3 bg-primary" aria-hidden="true" />{trend ? '7-day average' : label}</li>
                    {trend && <li className="flex items-center gap-1.5"><span className="h-2.5 w-3 bg-primary/20" aria-hidden="true" />Each day</li>}
                    {hasBefore && <li className="flex items-center gap-1.5"><span className="h-[3px] w-3 bg-slate-400" aria-hidden="true" />{beforeLabel}</li>}
                </ul>
                <p id={hint} className="min-h-[20px] w-full text-sm text-slate-700 sm:w-auto" aria-live="polite">
                    {active === null ? `Pick a ${name} for its numbers` : (
                        <><strong className="text-ink">{dateName(keys[active], true)}: {format(values[active])}</strong>
                            {trend && `, averaging ${format(main[active])}`}{hasBefore && `, was ${format(earlier![active])}`}</>
                    )}
                </p>
            </div>
            <div className="mt-4 pl-12 pr-2">
                <div
                    role="group"
                    tabIndex={0}
                    aria-label={`${label} over time. Use the left and right arrow keys.`}
                    aria-describedby={hint}
                    onKeyDown={onKeyDown}
                    onPointerDown={point}
                    onPointerMove={point}
                    onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
                    className="relative h-[240px] touch-pan-y rounded outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                    {[1, 0.5, 0].map((share) => (
                        <div key={share} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${share * 100}%` }} aria-hidden="true">
                            <span className="absolute right-full -translate-y-1/2 whitespace-nowrap pr-2 text-xs tabular-nums text-slate-600">{format(top * share)}</span>
                        </div>
                    ))}
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                        {hasBefore && <path d={line(earlier!)} className="fill-none stroke-slate-400" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
                        <path d={`${line(values)}L100,100L0,100Z`} className="fill-primary/15" />
                        <path d={line(main)} className="fill-none stroke-primary" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                    {active !== null && (
                        <div className="pointer-events-none absolute inset-y-0 w-px bg-slate-400" style={{ left: `${x(active)}%` }} aria-hidden="true">
                            <span className="absolute -left-[5px] h-2.5 w-2.5 translate-y-1/2 rounded-full bg-primary ring-2 ring-white" style={{ bottom: `${(main[active] / top) * 100}%` }} />
                        </div>
                    )}
                </div>
                <div className="flex justify-between pt-2 text-xs text-slate-600" aria-hidden="true">
                    {marks.map((i) => <span key={i}>{dateName(keys[i])}</span>)}
                </div>
            </div>
        </div>
    );
};

export default TrendChart;
