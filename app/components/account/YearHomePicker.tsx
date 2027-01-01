'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

interface YearHomePickerProps {
    path: string; // page the choices reload, e.g. "/earnings"
    year: number;
    thisYear: number;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
}

const navButton = 'press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-line bg-white text-ink transition hover:bg-band';

// Which home a page of figures is for
export const HomeSelect: React.FC<{
    homes: YearHomePickerProps['homes'];
    selectedHome: string | null;
    onChange: (home: string | null) => void;
}> = ({ homes, selectedHome, onChange }) => (
    <label className="flex items-center gap-2 text-sm font-semibold text-ink">
        Home
        <select
            value={selectedHome ?? ''}
            onChange={(e) => onChange(e.target.value || null)}
            className="min-h-[44px] rounded-xl border border-field bg-white px-3 font-normal outline-none focus:border-primary"
        >
            <option value="">All homes</option>
            {homes.map((h) => (
                <option key={h.id} value={h.id}>{h.title}{h.archived ? ' (archived)' : ''}</option>
            ))}
        </select>
    </label>
);

// Year and home filters above the earnings and analytics figures
const YearHomePicker: React.FC<YearHomePickerProps> = ({ path, year, thisYear, homes, selectedHome }) => {
    const router = useRouter();
    const query = (y: number, home: string | null) => `${path}?year=${y}${home ? `&home=${home}` : ''}`;

    return (
        <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
                <Link href={query(year - 1, selectedHome)} className={navButton} aria-label="Previous year"><IoChevronBack aria-hidden="true" /></Link>
                <h2 className="min-w-[4rem] text-center text-lg font-bold text-ink" aria-live="polite">{year}</h2>
                {year < thisYear + 1 ? (
                    <Link href={query(year + 1, selectedHome)} className={navButton} aria-label="Next year"><IoChevronForward aria-hidden="true" /></Link>
                ) : <span className={`${navButton} opacity-40`} aria-hidden="true"><IoChevronForward /></span>}
            </div>
            <HomeSelect homes={homes} selectedHome={selectedHome} onChange={(home) => router.push(query(year, home))} />
        </div>
    );
};

export default YearHomePicker;
