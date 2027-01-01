'use client';

import Change from './Change';

interface FigureTabsProps<Key extends string> {
    figures: Record<Key, { label: string; value: string; change?: number | null; points?: boolean }>;
    picked: Key;
    onPick: (key: Key) => void;
}

// The headline figures, each of which puts itself on the chart below
function FigureTabs<Key extends string>({ figures, picked, onPick }: FigureTabsProps<Key>) {
    return (
        <div role="group" aria-label="Figure to show" className="grid grid-cols-2 gap-x-4 border-b border-line sm:grid-cols-4">
            {(Object.keys(figures) as Key[]).map((key) => {
                const { label, value, change, points } = figures[key];
                return (
                    <button
                        key={key}
                        type="button"
                        aria-pressed={picked === key}
                        onClick={() => onPick(key)}
                        className={`-mb-px border-b-2 py-3 text-left transition ${picked === key ? 'border-primary' : 'border-transparent hover:border-line'}`}
                    >
                        <span className={`block text-sm font-semibold ${picked === key ? 'text-primary' : 'text-slate-600'}`}>{label}</span>
                        <span className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-2xl font-extrabold text-ink">{value}</span>
                            <Change change={change} points={points} />
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export default FigureTabs;
