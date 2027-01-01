'use client';

interface FigureTabsProps<Key extends string> {
    figures: Record<Key, { label: string; value: string; change?: number | null }>; // change is 0.25 for a quarter more
    picked: Key;
    onPick: (key: Key) => void;
}

// The headline figures, each of which puts itself on the chart below
function FigureTabs<Key extends string>({ figures, picked, onPick }: FigureTabsProps<Key>) {
    return (
        <div role="group" aria-label="Figure to show" className="grid grid-cols-2 gap-x-4 border-b border-line sm:grid-cols-4">
            {(Object.keys(figures) as Key[]).map((key) => {
                const { label, value, change } = figures[key];
                const rounded = change == null ? null : Math.round(change * 100);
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
                            {rounded !== null && (
                                <span className={`text-sm font-semibold ${rounded > 0 ? 'text-emerald-700' : rounded < 0 ? 'text-rose-700' : 'text-slate-600'}`}>
                                    <span className="sr-only">{rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'changed'} </span>
                                    <span aria-hidden="true">{rounded > 0 ? '↑' : rounded < 0 ? '↓' : ''}</span>{Math.abs(rounded)}%
                                </span>
                            )}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

export default FigureTabs;
