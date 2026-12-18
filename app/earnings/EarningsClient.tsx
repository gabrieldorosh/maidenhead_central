'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { IoChevronBack, IoChevronForward } from 'react-icons/io5';

import Container from '../components/Container';
import PageHeader from '../components/account/PageHeader';
import type { YearEarnings } from '../libs/earnings';

interface EarningsClientProps {
    earnings: YearEarnings;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
    thisYear: number;
    cleaningFee: { amount: number; isPlaceholder: boolean };
    serviceFeeRate: number;
}

const pounds = (value: number) =>
    `£${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const monthName = (month: number) =>
    new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month, 1)));

const EarningsClient: React.FC<EarningsClientProps> = ({ earnings, homes, selectedHome, thisYear, cleaningFee, serviceFeeRate }) => {
    const router = useRouter();
    const { year, months, totals } = earnings;
    const query = (y: number, home: string | null) => `/earnings?year=${y}${home ? `&home=${home}` : ''}`;
    const navButton = 'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-line bg-white text-ink hover:bg-band';
    const bookedNights = totals.nights.website + totals.nights.airbnb + totals.nights.manual;

    const tiles = [
        { label: 'Booking revenue', value: pounds(totals.revenue.total), note: `Website ${pounds(totals.revenue.website)} · Direct ${pounds(totals.revenue.manual)}` },
        { label: 'Paid', value: pounds(totals.paid), note: totals.awaiting ? `${pounds(totals.awaiting)} awaiting payment` : 'Nothing awaiting payment' },
        { label: 'Nights booked', value: String(bookedNights), note: `${totals.nights.airbnb} from Airbnb (no prices in the feed)` },
        { label: 'Occupancy', value: percent(totals.occupancy), note: `${totals.bookings} stay${totals.bookings === 1 ? '' : 's'} checking in` },
    ];

    return (
        <Container>
            <PageHeader
                title="Earnings"
                subtitle="Booking revenue, nights and occupancy per month. Money counts in the month guests check in."
            />

            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                    <Link href={query(year - 1, selectedHome)} className={navButton} aria-label="Previous year"><IoChevronBack aria-hidden="true" /></Link>
                    <h2 className="min-w-[4rem] text-center text-lg font-bold text-ink" aria-live="polite">{year}</h2>
                    {year < thisYear + 1 ? (
                        <Link href={query(year + 1, selectedHome)} className={navButton} aria-label="Next year"><IoChevronForward aria-hidden="true" /></Link>
                    ) : <span className={`${navButton} opacity-40`} aria-hidden="true"><IoChevronForward /></span>}
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold text-ink">
                    Home
                    <select
                        value={selectedHome ?? ''}
                        onChange={(e) => router.push(query(year, e.target.value || null))}
                        className="min-h-[44px] rounded-xl border border-line bg-white px-3 font-normal outline-none focus:border-primary"
                    >
                        <option value="">All homes</option>
                        {homes.map((h) => (
                            <option key={h.id} value={h.id}>{h.title}{h.archived ? ' (archived)' : ''}</option>
                        ))}
                    </select>
                </label>
            </div>

            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {tiles.map((tile) => (
                    <div key={tile.label} className="rounded-2xl border border-line bg-white p-4">
                        <p className="text-sm text-slate-600">{tile.label}</p>
                        <p className="mt-1 text-2xl font-extrabold text-ink">{tile.value}</p>
                        <p className="mt-1 text-xs text-slate-600">{tile.note}</p>
                    </div>
                ))}
            </div>

            <div className="overflow-x-auto rounded-2xl border border-line bg-white">
                <table className="w-full min-w-[760px] text-sm">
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
                            <th scope="col" className="px-3 py-3 text-right font-semibold">Cleaning*</th>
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
                                    <td className="px-3 py-2.5 text-right text-slate-600">{pounds(m.cleaningCost)}</td>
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
                            <td className="px-3 py-3 text-right">{pounds(totals.cleaningCost)}</td>
                            <td className="px-4 py-3 text-right">{pounds(totals.serviceFee)}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <div className="mt-4 space-y-1 text-sm text-slate-600">
                <p>* Estimates. Cleaning is {pounds(cleaningFee.amount)} per check-out{cleaningFee.isPlaceholder ? ' (placeholder until cleaner pay is agreed)' : ''}. Service fee is a placeholder {Math.round(serviceFeeRate * 100)}% of website bookings until the fee is decided.</p>
                <p>Airbnb stays count towards nights and occupancy only: their prices aren&apos;t in the calendar feed. Blocked dates aren&apos;t counted as available.</p>
            </div>
        </Container>
    );
};

export default EarningsClient;
