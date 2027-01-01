'use client';

import { useState } from 'react';

import type { TrafficRow } from '../libs/traffic';
import { percent } from './figures';

const SHOWN = 6;

// Names with a bar each, longest first. Shares are of everyone in the list, or
// of `outOf` where people can be in more than one row.
const BarList: React.FC<{ title: string; rows: TrafficRow[]; outOf?: number }> = ({ title, rows, outOf }) => {
    const [all, setAll] = useState(false);
    if (!rows.length) return null;
    const total = outOf ?? rows.reduce((sum, row) => sum + row.visitors, 0);
    const most = Math.max(...rows.map((row) => row.visitors));

    return (
        <section className="min-w-0">
            <h3 className="text-lg font-bold text-ink">{title}</h3>
            <ul className="mt-3 space-y-3">
                {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
                    <li key={row.label}>
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <span className="min-w-0 truncate text-slate-700">{row.label}</span>
                            <span className="shrink-0 tabular-nums text-slate-600">
                                <strong className="text-ink">{row.visitors.toLocaleString('en-GB')}</strong>
                                <span className="inline-block w-12 text-right">{percent(Math.min(1, row.visitors / total))}</span>
                            </span>
                        </div>
                        <div className="mt-1 h-2" aria-hidden="true">
                            <div className="h-full min-w-[2px] rounded-r bg-primary" style={{ width: `${(row.visitors / most) * 100}%` }} />
                        </div>
                    </li>
                ))}
            </ul>
            {rows.length > SHOWN && (
                <button type="button" onClick={() => setAll(!all)} className="mt-1 min-h-[44px] text-sm font-semibold text-primary">
                    {all ? 'Show fewer' : `Show all ${rows.length}`}
                </button>
            )}
        </section>
    );
};

export default BarList;
