'use client';

import { useState } from 'react';

import { CountRow, rowChange } from '../libs/trends';
import Change from './Change';
import { percent } from './figures';

const SHOWN = 6;

interface BarListProps {
    title: string;
    rows: CountRow[];
    outOf?: number; // for shares where one person can be in several rows; otherwise everyone in the list
    showShare?: boolean;
    compareShares?: boolean; // the change in each share, for periods of different lengths
}

// Names with a bar each, how many, their share, and the change since the period before
const BarList: React.FC<BarListProps> = ({ title, rows, outOf, showShare = true, compareShares }) => {
    const [all, setAll] = useState(false);
    const most = Math.max(...rows.map((row) => row.count));
    if (!(most > 0)) return null;
    const total = outOf ?? rows.reduce((sum, row) => sum + row.count, 0);
    const totalBefore = rows.reduce((sum, row) => sum + (row.before ?? 0), 0);
    const changes = rows.map((row) => {
        if (!compareShares) return rowChange(row);
        return totalBefore >= 10 ? row.count / total - row.before! / totalBefore : null; // fewer say little
    });
    const hasChanges = changes.some((change) => change !== null);

    return (
        <section className="min-w-0">
            <h3 className="text-lg font-bold text-ink">{title}</h3>
            <ul className="mt-3 space-y-3">
                {(all ? rows : rows.slice(0, rows.length > SHOWN + 1 ? SHOWN : rows.length)).map((row, i) => (
                    <li key={row.label}>
                        <div className="flex items-baseline justify-between gap-4 text-sm">
                            <span className="min-w-0 truncate text-slate-700">{row.label}</span>
                            <span className="flex shrink-0 items-baseline text-right tabular-nums text-slate-600">
                                <strong className="text-ink">{row.count.toLocaleString('en-GB')}</strong>
                                {showShare && <span className="w-12">{percent(Math.min(1, row.count / total))}</span>}
                                {hasChanges && (
                                    <span className="w-[72px]">
                                        {changes[i] === 'new' ? <span className="font-semibold text-emerald-700">New</span> : <Change change={changes[i] as number | null} points={compareShares} plain={compareShares} />}
                                    </span>
                                )}
                            </span>
                        </div>
                        <div className="mt-1 h-2" aria-hidden="true">
                            {row.count > 0 && <div className="h-full min-w-[2px] rounded-r bg-primary" style={{ width: `${(row.count / most) * 100}%` }} />}
                        </div>
                    </li>
                ))}
            </ul>
            {rows.length > SHOWN + 1 && (
                <button type="button" onClick={() => setAll(!all)} className="mt-1 min-h-[44px] text-sm font-semibold text-primary">
                    {all ? 'Show fewer' : `Show all ${rows.length}`}
                </button>
            )}
        </section>
    );
};

export default BarList;
