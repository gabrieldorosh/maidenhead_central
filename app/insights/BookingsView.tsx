'use client';

import Link from 'next/link';
import { useRef } from 'react';

import YearHomePicker from '../components/account/YearHomePicker';
import { useEdgeFade } from '../hooks/useEdgeFade';
import type { BookingStats } from '../libs/bookingStats';
import { formatPounds } from '../libs/money';
import { plural } from '../libs/plural';
import BarList from './BarList';
import Change from './Change';
import { finePercent, InsightsYear, monthName, nightsOf, percent } from './figures';
import InsightsChart from './InsightsChart';
import NumbersTable from './NumbersTable';

export interface BookingsViewProps {
    current: InsightsYear;
    previous: InsightsYear;
    monthsDone: number;
    stats: BookingStats;
    statsBefore: BookingStats; // the year before
    upcoming: { days: number; booked: number; available: number }[] | null; // null for another year
    perHome: Record<string, { revenue: number; nights: number; change: number | null; occupancy: number; averageNight: number | null }>;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
}

const NONE = '–';
const wholePounds = (value: number | null) => (value === null ? NONE : formatPounds(Math.round(value)));

const DETAILS = ['Average per night', 'Average stay', 'Nights booked without Airbnb', 'Booked ahead', 'Time to answer', 'Requests accepted', 'Cancelled', 'Returning guests'];

function replyTime(hours: number | null): string {
    if (hours === null) return NONE;
    if (hours < 1) return 'Under an hour';
    return hours < 48 ? plural(Math.round(hours), 'hour') : plural(Math.round(hours / 24), 'day');
}

const BookingsView: React.FC<BookingsViewProps> = ({ current, previous, monthsDone, stats, statsBefore, upcoming, perHome, homes, selectedHome, thisYear }) => {
    const tableRef = useRef<HTMLDivElement>(null);
    useEdgeFade(tableRef);
    const { earnings, requests } = current;
    const { year, months } = earnings;
    const lastYear = year - 1;
    const withoutAirbnb = ({ earnings: { totals: t } }: InsightsYear) => (nightsOf(t) ? percent((nightsOf(t) - t.nights.airbnb) / nightsOf(t)) : NONE);
    const share = (value: number | null) => (value === null ? NONE : finePercent(value));

    const figuresOf = (from: BookingStats, all: InsightsYear) => [
        wholePounds(from.averageNight),
        from.averageStay === null ? NONE : `${from.averageStay.toFixed(1)} nights`,
        withoutAirbnb(all),
        from.bookedAhead === null ? NONE : plural(Math.round(from.bookedAhead), 'day'),
        replyTime(from.replyHours),
        all.requests.totals.total ? percent(all.requests.totals.accepted / all.requests.totals.total) : NONE,
        share(from.cancelledShare),
        share(from.returningShare),
    ];
    const before = figuresOf(statsBefore, previous);
    const details = figuresOf(stats, current).map((value, i) => ({ label: DETAILS[i], value, was: before[i] }));
    const compare = (kind: 'lengths' | 'ahead' | 'groups' | 'arrivals' | 'nightsByDay') =>
        stats[kind].map((row, i) => ({ ...row, before: statsBefore[kind][i].count }));

    // Every home, to compare them even when one is picked above
    const compared = homes
        .filter((home) => !home.archived || home.id === selectedHome)
        .map((home) => ({ ...home, ...perHome[home.id], requests: requests.byHome[home.id]?.total ?? 0, accepted: requests.byHome[home.id]?.accepted ?? 0 }))
        .sort((a, b) => b.nights - a.nights);

    return (
        <>
            <YearHomePicker path="/insights" year={year} thisYear={thisYear} homes={homes} selectedHome={selectedHome} />

            <InsightsChart current={current} previous={previous} monthsDone={monthsDone} />

            {upcoming && (
                <section className="mt-12">
                    <h3 className="text-lg font-bold text-ink">Booked so far</h3>
                    <ul className="mt-3 space-y-3">
                        {upcoming.map(({ days, booked, available }) => (
                            <li key={days}>
                                <div className="flex items-baseline justify-between gap-4 text-sm">
                                    <span className="text-slate-700">Next {days} days</span>
                                    <span className="tabular-nums text-slate-600">{booked} of {plural(available, 'night')} <strong className="ml-2 text-ink">{available ? percent(Math.min(1, booked / available)) : NONE}</strong></span>
                                </div>
                                <div className="mt-1 h-2 overflow-hidden rounded-r bg-primary/10" aria-hidden="true">
                                    <div className="h-full rounded-r bg-primary" style={{ width: `${available ? Math.min(1, booked / available) * 100 : 0}%` }} />
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <section className="mt-12">
                <h3 className="text-lg font-bold text-ink">In more detail</h3>
                <dl className="mt-3 grid gap-x-12 text-sm md:grid-cols-2">
                    {details.map(({ label, value, was }) => (
                        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                            <dt className="text-slate-700">{label}</dt>
                            <dd className="text-right">
                                <span className="text-base font-bold text-ink">{value}</span>
                                {was !== NONE && <span className="block text-xs text-slate-600">{was} in {lastYear}</span>}
                            </dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className="mt-12">
                <h3 className="text-lg font-bold text-ink" id="by-home">By home</h3>
                <div ref={tableRef} className="mt-1 overflow-x-auto">
                    <table className="w-full min-w-[640px] text-sm" aria-labelledby="by-home">
                        <thead className="border-b border-line text-slate-600">
                            <tr>
                                <th scope="col" className="py-2 text-left font-semibold">Home</th>
                                {['Revenue', 'Nights', 'Occupancy', 'Per night', 'Requests', 'Accepted'].map((label) => (
                                    <th key={label} scope="col" className="py-2 pl-3 text-right font-semibold">{label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line tabular-nums">
                            {compared.map((home) => (
                                <tr key={home.id}>
                                    <th scope="row" className="whitespace-nowrap py-3 text-left font-semibold text-ink">{home.title}</th>
                                    <td className="py-3 pl-3 text-right">{wholePounds(home.revenue)}</td>
                                    <td className="whitespace-nowrap py-3 pl-3 text-right"><Change change={home.change} /> {home.nights}</td>
                                    <td className="py-3 pl-3 text-right">{percent(home.occupancy)}</td>
                                    <td className="py-3 pl-3 text-right">{wholePounds(home.averageNight)}</td>
                                    <td className="py-3 pl-3 text-right">{home.requests}</td>
                                    <td className="py-3 pl-3 text-right">{home.accepted}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
                <BarList title="How long guests stay" rows={compare('lengths')} compareShares />
                <BarList title="How far ahead they book" rows={compare('ahead')} compareShares />
                <BarList title="Group size" rows={compare('groups')} compareShares />
                <BarList title="Arrival day" rows={compare('arrivals')} compareShares />
                <BarList title="Nights booked by day" rows={compare('nightsByDay')} compareShares />
            </div>

            <NumbersTable
                caption={`Booking figures by month in ${year}`}
                fileName={`bookings-${year}`}
                head={['Month', 'Revenue', 'Nights', 'Occupancy', 'Requests', 'Accepted']}
                rows={months.map((m) => [
                    monthName(m.month, 'short'), formatPounds(m.revenue.total), String(nightsOf(m)), percent(m.occupancy),
                    String(requests.months[m.month].total), String(requests.months[m.month].accepted),
                ])}
            />

            <p className="mt-4 text-sm text-slate-600">
                Revenue and the average per night leave out Airbnb stays, which come without prices, and include cleaning. Practice requests aren&apos;t counted.
                Payments and fees are on the{' '}
                <Link href={`/earnings?year=${year}${selectedHome ? `&home=${selectedHome}` : ''}`} className="font-semibold text-primary underline underline-offset-2">Earnings</Link> page.
            </p>
        </>
    );
};

export default BookingsView;
