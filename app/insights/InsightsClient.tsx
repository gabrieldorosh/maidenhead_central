'use client';

import Link from 'next/link';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import YearHomePicker from '../components/account/YearHomePicker';
import type { YearEarnings } from '../libs/earnings';
import { VIEW_DAYS } from '../libs/listingViews';
import { formatPounds } from '../libs/money';
import { acceptedShare, YearRequestStats } from '../libs/requestStats';
import MonthChart from './MonthChart';

interface InsightsClientProps {
    earnings: YearEarnings;
    requests: YearRequestStats;
    views: Record<string, number> | null; // per home; null when not available
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
}

const percent = (value: number) => `${Math.round(value * 100)}%`;
const wholePounds = (value: number) => formatPounds(Math.round(value));
const count = (value: number, one: string) => `${value.toLocaleString('en-GB')} ${one}${value === 1 ? '' : 's'}`;
const monthName = (month: number) =>
    new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month, 1)));

// Bookings use the calendar's colours
const WEBSITE = 'bg-primary';
const DIRECT = 'bg-emerald-600';
const AIRBNB = 'bg-rose-500';

const InsightsClient: React.FC<InsightsClientProps> = ({ earnings, requests, views, homes, selectedHome, thisYear }) => {
    const { year, months, totals } = earnings;
    const nightsOf = ({ nights }: Pick<(typeof months)[number], 'nights'>) => nights.website + nights.airbnb + nights.manual;
    const share = acceptedShare(requests.totals);

    const interest = homes
        .filter((home) => !home.archived || home.id === selectedHome)
        .map((home) => {
            const asked = requests.byHome[home.id]?.total ?? 0;
            return { ...home, asked, accepted: requests.byHome[home.id]?.accepted ?? 0, size: views ? views[home.id] ?? 0 : asked };
        })
        .sort((a, b) => b.size - a.size);
    const mostInterest = Math.max(1, ...interest.map((home) => home.size));

    return (
        <Container>
            <PageHeader title="Analytics" subtitle="How the homes are doing, month by month." />
            <YearHomePicker path="/insights" year={year} thisYear={thisYear} homes={homes} selectedHome={selectedHome} />

            <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
                <MonthChart
                    title="Booking revenue"
                    value={formatPounds(totals.revenue.total)}
                    note="Airbnb doesn't share its prices"
                    format={wholePounds}
                    series={[
                        { label: 'Website', color: WEBSITE, values: months.map((m) => m.revenue.website) },
                        { label: 'Booked directly', color: DIRECT, values: months.map((m) => m.revenue.manual) },
                    ]}
                />
                <MonthChart
                    title="Nights booked"
                    value={nightsOf(totals).toLocaleString('en-GB')}
                    note={`${totals.nights.website + totals.nights.manual} without Airbnb`}
                    format={(value) => String(value)}
                    series={[
                        { label: 'Website', color: WEBSITE, values: months.map((m) => m.nights.website) },
                        { label: 'Booked directly', color: DIRECT, values: months.map((m) => m.nights.manual) },
                        { label: 'Airbnb', color: AIRBNB, values: months.map((m) => m.nights.airbnb) },
                    ]}
                />
                <MonthChart
                    title="Occupancy"
                    value={percent(totals.occupancy)}
                    note="Of the nights that weren't blocked"
                    format={percent}
                    max={1}
                    series={[{ label: 'Occupancy', color: WEBSITE, values: months.map((m) => m.occupancy) }]}
                    detail={(m) => `${nightsOf(months[m])} of ${count(months[m].availableNights, 'night')}`}
                />
                <MonthChart
                    title="Booking requests"
                    value={requests.totals.total.toLocaleString('en-GB')}
                    note={share === null ? 'None answered yet' : `${percent(share)} of answered requests accepted`}
                    format={(value) => String(value)}
                    series={[
                        { label: 'Accepted', color: WEBSITE, values: requests.months.map((m) => m.accepted) },
                        { label: 'Waiting', color: 'bg-gold', values: requests.months.map((m) => m.waiting) },
                        { label: 'Not accepted', color: 'bg-slate-400', values: requests.months.map((m) => m.notAccepted) },
                    ]}
                />
            </div>

            <section className="mt-12">
                <h3 className="text-lg font-bold text-ink">Interest by home</h3>
                <p className="text-sm text-slate-600">
                    {views ? `Views of each home's page in the last ${VIEW_DAYS} days, including your own.` : `Booking requests for each home in ${year}.`}
                </p>
                <ul className="mt-4 space-y-5">
                    {interest.map((home) => (
                        <li key={home.id}>
                            <div className="flex items-baseline justify-between gap-4">
                                <span className="min-w-0 truncate font-semibold text-ink">{home.title}</span>
                                <span className="shrink-0 font-bold text-ink">{count(home.size, views ? 'view' : 'request')}</span>
                            </div>
                            <div className="mt-1.5 h-2.5 rounded-r bg-band">
                                <div
                                    className={`h-full rounded-r ${selectedHome && home.id !== selectedHome ? 'bg-slate-400' : 'bg-primary'}`}
                                    style={{ width: `${(home.size / mostInterest) * 100}%` }}
                                />
                            </div>
                            <p className="mt-1.5 text-sm text-slate-600">
                                {views ? `${count(home.asked, 'request')} in ${year}, ${home.accepted} accepted` : `${home.accepted} accepted`}
                            </p>
                        </li>
                    ))}
                </ul>
            </section>

            <details className="mt-10">
                <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold text-primary">Show the numbers</summary>
                <div className="mt-2 overflow-x-auto rounded-2xl border border-line">
                    <table className="w-full min-w-[560px] text-sm">
                        <caption className="sr-only">Analytics by month in {year}</caption>
                        <thead className="bg-band text-slate-700">
                            <tr>
                                <th scope="col" className="px-4 py-3 text-left font-semibold">Month</th>
                                {['Revenue', 'Nights', 'Occupancy', 'Requests', 'Accepted'].map((label) => (
                                    <th key={label} scope="col" className="px-4 py-3 text-right font-semibold">{label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line tabular-nums">
                            {months.map((m) => (
                                <tr key={m.month}>
                                    <th scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{monthName(m.month)}</th>
                                    <td className="px-4 py-2.5 text-right">{formatPounds(m.revenue.total)}</td>
                                    <td className="px-4 py-2.5 text-right">{nightsOf(m)}</td>
                                    <td className="px-4 py-2.5 text-right">{percent(m.occupancy)}</td>
                                    <td className="px-4 py-2.5 text-right">{requests.months[m.month].total}</td>
                                    <td className="px-4 py-2.5 text-right">{requests.months[m.month].accepted}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>

            <p className="mt-4 text-sm text-slate-600">
                Revenue counts in the month guests check in, and requests in the month they were sent. Payments and fees are on the{' '}
                <Link href={`/earnings?year=${year}${selectedHome ? `&home=${selectedHome}` : ''}`} className="font-semibold text-primary underline underline-offset-2">Earnings</Link> page.
            </p>
        </Container>
    );
};

export default InsightsClient;
