'use client';

import { useRef } from 'react';

import { formatPounds } from '@/app/libs/money';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import YearHomePicker from '../components/account/YearHomePicker';
import { useEdgeFade } from '../hooks/useEdgeFade';
import type { YearEarnings } from '../libs/earnings';
import { plural } from '@/app/libs/plural';

interface EarningsClientProps {
    earnings: YearEarnings;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
    serviceFeeRate: number;
}

const pounds = formatPounds;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const monthName = (month: number) =>
    new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month, 1)));

const EarningsClient: React.FC<EarningsClientProps> = ({ earnings, homes, selectedHome, thisYear, serviceFeeRate }) => {
    const tableRef = useRef<HTMLDivElement>(null);
    useEdgeFade(tableRef);
    const { year, months, totals } = earnings;
    const bookedNights = totals.nights.website + totals.nights.airbnb + totals.nights.manual;

    const tiles = [
        { label: 'Booking revenue', value: pounds(totals.revenue.total), note: `Website ${pounds(totals.revenue.website)} · Direct ${pounds(totals.revenue.manual)}` },
        { label: 'Paid', value: pounds(totals.paid), note: [totals.awaiting ? `${pounds(totals.awaiting)} awaiting payment` : 'Nothing awaiting payment', totals.kept ? `${pounds(totals.kept)} kept from cancelled bookings` : ''].filter(Boolean).join(' · ') },
        { label: 'Nights booked', value: String(bookedNights), note: `${totals.nights.airbnb} from Airbnb (no prices in the feed)` },
        { label: 'Occupancy', value: percent(totals.occupancy), note: `${plural(totals.bookings, 'stay')} checking in` },
    ];

    return (
        <Container>
            <PageHeader
                title="Earnings"
                subtitle="Money counts in the month guests check in."
            />

            <YearHomePicker path="/earnings" year={year} thisYear={thisYear} homes={homes} selectedHome={selectedHome} />

            <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-line">
                {tiles.map((tile) => (
                    <div key={tile.label} className="lg:px-6 lg:first:pl-0">
                        <p className="text-sm text-slate-600">{tile.label}</p>
                        <p className="mt-1 text-2xl font-extrabold text-ink">{tile.value}</p>
                        <p className="mt-1 text-xs text-slate-600">{tile.note}</p>
                    </div>
                ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-line bg-white has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-primary">
                <div ref={tableRef} tabIndex={0} role="group" aria-label="Earnings by month" className="overflow-x-auto outline-none">
                    <table className="w-full min-w-[860px] text-sm">
                        <caption className="sr-only">Earnings by month in {year}</caption>
                        <thead className="bg-band text-left text-slate-700">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Month</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Website</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Direct</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Total</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Awaiting</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Nights</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Occupancy</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Cleans</th>
                                <th scope="col" className="px-3 py-3 text-right font-semibold">Cleaner pay</th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">Service fee*</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {months.map((m) => {
                                const nights = m.nights.website + m.nights.airbnb + m.nights.manual;
                                return (
                                    <tr key={m.month}>
                                        <th scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{monthName(m.month)}</th>
                                        <td className="px-3 py-2.5 text-right">{pounds(m.revenue.website)}</td>
                                        <td className="px-3 py-2.5 text-right">{pounds(m.revenue.manual)}</td>
                                        <td className="px-3 py-2.5 text-right font-semibold text-ink">{pounds(m.revenue.total)}</td>
                                        <td className={`px-3 py-2.5 text-right ${m.awaiting ? 'text-amber-800' : 'text-slate-500'}`}>{pounds(m.awaiting)}</td>
                                        <td className="px-3 py-2.5 text-right" title={`Website ${m.nights.website}, Airbnb ${m.nights.airbnb}, direct ${m.nights.manual}`}>{nights}</td>
                                        <td className="px-3 py-2.5 text-right">{percent(m.occupancy)}</td>
                                        <td className="px-3 py-2.5 text-right">{m.cleans}</td>
                                        <td className="px-3 py-2.5 text-right">{pounds(m.cleanerPay)}</td>
                                        <td className="px-4 py-2.5 text-right text-slate-600">{pounds(m.serviceFee)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot className="border-t-2 border-line bg-band font-bold text-ink">
                            <tr>
                                <th scope="row" className="px-4 py-3 text-left">{year}</th>
                                <td className="px-3 py-3 text-right">{pounds(totals.revenue.website)}</td>
                                <td className="px-3 py-3 text-right">{pounds(totals.revenue.manual)}</td>
                                <td className="px-3 py-3 text-right">{pounds(totals.revenue.total)}</td>
                                <td className="px-3 py-3 text-right">{pounds(totals.awaiting)}</td>
                                <td className="px-3 py-3 text-right">{bookedNights}</td>
                                <td className="px-3 py-3 text-right">{percent(totals.occupancy)}</td>
                                <td className="px-3 py-3 text-right">{totals.cleans}</td>
                                <td className="px-3 py-3 text-right">{pounds(totals.cleanerPay)}</td>
                                <td className="px-4 py-3 text-right">{pounds(totals.serviceFee)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>

            <div className="mt-4 space-y-1 text-sm text-slate-600">
                <p>* Estimate: {Math.round(serviceFeeRate * 1000) / 10}% of website bookings.</p>
                <p>Cleaner pay counts in the month of the clean, once a cleaner is chosen for it.</p>
                <p>Airbnb stays count towards nights and occupancy only: their prices aren&apos;t in the calendar feed. Blocked dates aren&apos;t counted as available.</p>
            </div>
        </Container>
    );
};

export default EarningsClient;
