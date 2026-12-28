'use client';

import Link from 'next/link';
import { useRef } from 'react';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import YearHomePicker from '../components/account/YearHomePicker';
import { useEdgeFade } from '../hooks/useEdgeFade';
import { VIEW_DAYS } from '../libs/listingViews';
import { formatPounds } from '../libs/money';
import { InsightsYear, monthName, nightsOf, percent } from './figures';
import InsightsChart from './InsightsChart';

interface InsightsClientProps {
    current: InsightsYear;
    previous: InsightsYear;
    views: Record<string, number> | null; // per home; null when not available
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
}

const InsightsClient: React.FC<InsightsClientProps> = ({ current, previous, views, homes, selectedHome, thisYear }) => {
    const tableRef = useRef<HTMLDivElement>(null);
    useEdgeFade(tableRef);
    const { earnings, requests } = current;
    const { year, months } = earnings;

    // Every home, to compare them even when one is picked above
    const compared = homes
        .filter((home) => !home.archived || home.id === selectedHome)
        .map((home) => ({
            ...home,
            views: views?.[home.id] ?? 0,
            requests: requests.byHome[home.id]?.total ?? 0,
            accepted: requests.byHome[home.id]?.accepted ?? 0,
        }))
        .sort((a, b) => b.views - a.views || b.requests - a.requests);

    return (
        <Container>
            <PageHeader title="Analytics" />
            <YearHomePicker path="/insights" year={year} thisYear={thisYear} homes={homes} selectedHome={selectedHome} />

            <InsightsChart current={current} previous={previous} />

            <section className="mt-10">
                <h3 className="text-lg font-bold text-ink" id="by-home">By home</h3>
                <table className="mt-1 w-full text-sm" aria-labelledby="by-home">
                    <thead className="border-b border-line text-slate-600">
                        <tr>
                            <th scope="col" className="py-2 text-left font-semibold">Home</th>
                            {views && <th scope="col" className="py-2 pl-3 text-right font-semibold">Views</th>}
                            <th scope="col" className="py-2 pl-3 text-right font-semibold">Requests</th>
                            <th scope="col" className="py-2 pl-3 text-right font-semibold">Accepted</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {compared.map((home) => (
                            <tr key={home.id}>
                                <th scope="row" className="py-3 text-left font-semibold text-ink">{home.title}</th>
                                {views && <td className="py-3 pl-3 text-right">{home.views.toLocaleString('en-GB')}</td>}
                                <td className="py-3 pl-3 text-right">{home.requests}</td>
                                <td className="py-3 pl-3 text-right">{home.accepted}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {views && <p className="mt-2 text-sm text-slate-600">Views are for the last {VIEW_DAYS} days, including your own.</p>}
            </section>

            <details className="mt-8">
                <summary className="min-h-[44px] cursor-pointer py-2.5 font-semibold text-primary">Show the numbers</summary>
                <div className="mt-2 overflow-hidden rounded-2xl border border-line">
                    <div ref={tableRef} className="overflow-x-auto">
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
                                        <th scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{monthName(m.month, 'short')}</th>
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
                </div>
            </details>

            <p className="mt-4 text-sm text-slate-600">
                Revenue leaves out Airbnb stays, which come without prices. Payments and fees are on the{' '}
                <Link href={`/earnings?year=${year}${selectedHome ? `&home=${selectedHome}` : ''}`} className="font-semibold text-primary underline underline-offset-2">Earnings</Link> page.
            </p>
        </Container>
    );
};

export default InsightsClient;
