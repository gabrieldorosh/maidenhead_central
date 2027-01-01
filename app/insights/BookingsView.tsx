'use client';

import Link from 'next/link';
import { useRef } from 'react';

import YearHomePicker from '../components/account/YearHomePicker';
import { useEdgeFade } from '../hooks/useEdgeFade';
import type { BookingStats } from '../libs/bookingStats';
import { formatPounds } from '../libs/money';
import { plural } from '../libs/plural';
import { finePercent, InsightsYear, monthName, nightsOf, percent } from './figures';
import InsightsChart from './InsightsChart';
import NumbersTable from './NumbersTable';

export interface BookingsViewProps {
    current: InsightsYear;
    previous: InsightsYear;
    stats: BookingStats;
    perHome: Record<string, { nights: number; occupancy: number; averageNight: number | null }>;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
}

const NONE = '–';
const wholePounds = (value: number | null) => (value === null ? NONE : formatPounds(Math.round(value)));

function replyTime(hours: number | null): string {
    if (hours === null) return NONE;
    if (hours < 1) return 'Under an hour';
    return hours < 48 ? plural(Math.round(hours), 'hour') : plural(Math.round(hours / 24), 'day');
}

const BookingsView: React.FC<BookingsViewProps> = ({ current, previous, stats, perHome, homes, selectedHome, thisYear }) => {
    const tableRef = useRef<HTMLDivElement>(null);
    useEdgeFade(tableRef);
    const { earnings, requests } = current;
    const { year, months, totals } = earnings;
    const nights = nightsOf(totals);

    const details: [label: string, value: string][] = [
        ['Average per night', wholePounds(stats.averageNight)],
        ['Average stay', stats.averageStay === null ? NONE : `${stats.averageStay.toFixed(1)} nights`],
        ['Nights booked without Airbnb', nights ? percent((nights - totals.nights.airbnb) / nights) : NONE],
        ['Booked ahead', stats.bookedAhead === null ? NONE : plural(Math.round(stats.bookedAhead), 'day')],
        ['Time to answer', replyTime(stats.replyHours)],
        ['Cancelled', stats.cancelledShare === null ? NONE : finePercent(stats.cancelledShare)],
    ];

    // Every home, to compare them even when one is picked above
    const compared = homes
        .filter((home) => !home.archived || home.id === selectedHome)
        .map((home) => ({ ...home, ...perHome[home.id], requests: requests.byHome[home.id]?.total ?? 0, accepted: requests.byHome[home.id]?.accepted ?? 0 }))
        .sort((a, b) => b.nights - a.nights);

    return (
        <>
            <YearHomePicker path="/insights" year={year} thisYear={thisYear} homes={homes} selectedHome={selectedHome} />

            <InsightsChart current={current} previous={previous} />

            <section className="mt-12">
                <h3 className="text-lg font-bold text-ink">In more detail</h3>
                <dl className="mt-3 grid gap-x-12 text-sm md:grid-cols-2">
                    {details.map(([label, value]) => (
                        <div key={label} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                            <dt className="text-slate-700">{label}</dt>
                            <dd className="text-base font-bold text-ink">{value}</dd>
                        </div>
                    ))}
                </dl>
            </section>

            <section className="mt-12">
                <h3 className="text-lg font-bold text-ink" id="by-home">By home</h3>
                <div ref={tableRef} className="mt-1 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-sm" aria-labelledby="by-home">
                        <thead className="border-b border-line text-slate-600">
                            <tr>
                                <th scope="col" className="py-2 text-left font-semibold">Home</th>
                                {['Nights', 'Occupancy', 'Per night', 'Requests', 'Accepted'].map((label) => (
                                    <th key={label} scope="col" className="py-2 pl-3 text-right font-semibold">{label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line tabular-nums">
                            {compared.map((home) => (
                                <tr key={home.id}>
                                    <th scope="row" className="whitespace-nowrap py-3 text-left font-semibold text-ink">{home.title}</th>
                                    <td className="py-3 pl-3 text-right">{home.nights}</td>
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
