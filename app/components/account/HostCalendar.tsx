'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

import { useEdgeFade } from '@/app/hooks/useEdgeFade';
import { addMonths, buildCalendarRows, CalendarReservation } from '@/app/libs/reservationCalendar';
import { RESERVATION_KIND_LABEL, ReservationKind } from '@/app/libs/reservationSource';

const KIND_CLASS: Record<ReservationKind, string> = {
    website: 'bg-primary text-white',
    airbnb: 'bg-rose-600 text-white',
    manual: 'bg-emerald-700 text-white',
    blocked: 'bg-slate-500 text-white',
};

const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow', timeZone: 'UTC' });
const longDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

const ukToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

interface HostCalendarProps {
    listings: { id: string; title: string }[];
    reservations: CalendarReservation[];
}

// Month view of every home's bookings (#48): a row per home, a column per day
const HostCalendar: React.FC<HostCalendarProps> = ({ listings, reservations }) => {
    const today = ukToday();
    const [view, setView] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) - 1 }));

    const rows = useMemo(
        () => buildCalendarRows(listings, reservations, view.year, view.month),
        [listings, reservations, view]
    );
    const days = rows[0]?.cells.map((c) => c.date) ?? [];
    const title = monthName.format(new Date(Date.UTC(view.year, view.month, 1)));
    const move = (delta: number) => setView((v) => addMonths(v.year, v.month, delta));

    // The month is wider than a phone: start at today rather than the 1st
    const scroller = useRef<HTMLDivElement>(null);
    useEdgeFade(scroller, rows.length > 0, true);
    const todayRef = useRef<HTMLTableCellElement>(null);
    useEffect(() => {
        const box = scroller.current;
        if (!box) return;
        const names = box.querySelector('th')?.clientWidth ?? 0; // stays put on the left
        box.scrollLeft = todayRef.current ? todayRef.current.offsetLeft - names - todayRef.current.clientWidth : 0;
    }, [view]);

    const navButton = 'press inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-line bg-white text-ink transition hover:bg-band';

    return (
        <section aria-labelledby="calendar-title" className="rounded-2xl border border-line bg-white p-4 md:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <button type="button" onClick={() => move(-1)} className={navButton} aria-label="Previous month">
                        <IoChevronBack aria-hidden="true" />
                    </button>
                    <h2 id="calendar-title" aria-live="polite" className="min-w-[10rem] text-center text-lg font-bold text-ink">{title}</h2>
                    <button type="button" onClick={() => move(1)} className={navButton} aria-label="Next month">
                        <IoChevronForward aria-hidden="true" />
                    </button>
                </div>
                <ul className="flex flex-wrap gap-3 text-xs text-slate-700" aria-label="Key">
                    {(Object.keys(KIND_CLASS) as ReservationKind[]).map((kind) => (
                        <li key={kind} className="flex items-center gap-1.5">
                            <span className={`inline-block h-3 w-3 rounded-sm ${KIND_CLASS[kind]}`} aria-hidden="true" />
                            {RESERVATION_KIND_LABEL[kind]}
                        </li>
                    ))}
                </ul>
            </div>

            {rows.length === 0 ? (
                <p className="text-sm text-slate-600">No homes to show yet.</p>
            ) : (
                <div ref={scroller} tabIndex={0} role="group" aria-label="Homes by day" className="relative overflow-x-auto">
                    <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-y-1 text-xs">
                        <caption className="sr-only">Booked nights per home in {title}</caption>
                        <thead>
                            <tr>
                                <th scope="col" className="sticky left-0 z-10 w-36 bg-white pr-3 text-left text-sm font-semibold text-slate-600">Home</th>
                                {days.map((date) => (
                                    <th key={date} ref={date === today ? todayRef : undefined} scope="col" className={`px-0 text-center font-medium ${date === today ? 'text-primary' : 'text-slate-500'}`}>
                                        <abbr title={longDay.format(new Date(`${date}T00:00:00Z`))} className="no-underline">
                                            <span className="block">{weekday.format(new Date(`${date}T00:00:00Z`))}</span>
                                            <span className={`mx-auto block w-6 max-w-full rounded-full ${date === today ? 'bg-primary text-white' : ''}`}>{Number(date.slice(8))}</span>
                                        </abbr>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.listingId}>
                                    <th scope="row" className="sticky left-0 z-20 truncate bg-white pr-3 text-left text-sm font-semibold text-ink">
                                        {row.title}
                                        <span className="block text-xs font-normal text-slate-500">{row.bookedNights} night{row.bookedNights === 1 ? '' : 's'} booked</span>
                                    </th>
                                    {row.cells.map(({ date, stay }) => (
                                        <td key={date} className="relative h-10 p-0">
                                            {stay ? (
                                                <div
                                                    title={`${stay.label} · ${stay.nights} night${stay.nights === 1 ? '' : 's'}`}
                                                    className={`h-8 text-[11px] font-semibold ${KIND_CLASS[stay.kind]} ${stay.isFirstShown ? 'ml-0.5 rounded-l-md' : ''} ${stay.isLastNight ? 'mr-0.5 rounded-r-md' : ''}`}
                                                >
                                                    {/* The label sits on the first night and runs over the following ones without widening the column */}
                                                    {stay.isFirstShown
                                                        ? <span style={{ width: `calc(${stay.shownNights * 100}% - 0.75rem)` }} className="pointer-events-none absolute left-1.5 top-1/2 z-10 -translate-y-1/2 overflow-hidden text-ellipsis whitespace-nowrap text-white">{stay.label}</span>
                                                        : <span className="sr-only">{stay.label}</span>}
                                                </div>
                                            ) : (
                                                <div className={`h-8 ${date === today ? 'bg-band' : ''}`}><span className="sr-only">Free</span></div>
                                            )}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
};

export default HostCalendar;
