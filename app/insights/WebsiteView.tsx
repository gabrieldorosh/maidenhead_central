'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { HomeSelect } from '../components/account/YearHomePicker';
import { plural } from '../libs/plural';
import { change, COUNTING_SINCE, Period, PeriodKey, PERIODS, sum, Traffic } from '../libs/traffic';
import { averageByWeekday, biggestMove, CountRow, weekAverage } from '../libs/trends';
import BarList from './BarList';
import Change from './Change';
import { dateName, finePercent, percent } from './figures';
import FigureTabs from './FigureTabs';
import NumbersTable from './NumbersTable';
import TrendChart from './TrendChart';

export interface WebsiteViewProps {
    traffic: Traffic | null; // null when Vercel's figures can't be loaded
    requests: { current: number[]; before: number[] | null }; // from our own records, so none are missed
    messages: number; // from the contact page
    period: Period;
    periodKey: PeriodKey;
    homes: { id: string; title: string; archived: boolean }[];
    selectedHome: string | null;
}

const whole = (value: number) => Math.round(value).toLocaleString('en-GB');
const average = (value: number) => (value < 10 ? value.toFixed(1) : whole(value));

// What stands out from the period before, in words
function highlights({ sources, pages }: Traffic, days: CountRow[], homeTitles: string[]): string[] {
    const visitors = (row: CountRow) => `${plural(row.count, 'visitor')}, ${row.count > row.before! ? 'up' : 'down'} from ${whole(row.before!)}`;
    const up = biggestMove(sources, 1), down = biggestMove(sources, -1);
    const homes = pages.filter((row) => homeTitles.includes(row.label));
    const home = biggestMove(homes, 1) ?? biggestMove(homes, -1);
    const busiest = [...days].sort((a, b) => b.count - a.count)[0];
    const from = (label: string) => (label === 'Direct or unknown' ? 'Coming straight to the site' : label);
    return [
        up && `${from(up.label)} grew most: ${visitors(up)}.`,
        down && `${from(down.label)} fell most: ${visitors(down)}.`,
        home && `${home.label} had ${visitors(home)}.`,
        busiest?.count >= 1 && `${busiest.label} is the busiest day, with ${average(busiest.count)} visitors on average.`,
    ].filter((line): line is string => !!line);
}

const WebsiteView: React.FC<WebsiteViewProps> = ({ traffic, requests, messages, period, periodKey, homes, selectedHome }) => {
    const router = useRouter();
    const [picked, setPicked] = useState<'visitors' | 'views' | 'requests' | 'asked'>('visitors');
    const query = (key: PeriodKey, home: string | null) => `/insights?view=website&days=${key}${home ? `&home=${home}` : ''}`;

    const filters = (
        <div className="mb-6 flex flex-wrap items-center gap-3">
            <div className="flex rounded-xl border border-line bg-white p-1" role="group" aria-label="Period">
                {PERIODS.map(({ key, label }) => (
                    <Link
                        key={key}
                        href={query(key, selectedHome)}
                        scroll={false}
                        aria-current={key === periodKey ? 'true' : undefined}
                        className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold text-slate-700 transition hover:bg-band aria-[current=true]:bg-primary aria-[current=true]:text-white sm:px-3"
                    >
                        {label}
                    </Link>
                ))}
            </div>
            <HomeSelect homes={homes} selectedHome={selectedHome} onChange={(home) => router.push(query(periodKey, home))} />
        </div>
    );

    if (!traffic) {
        return (
            <>
                {filters}
                <p className="text-slate-700">Visitor figures can&apos;t be loaded right now. Please try again in a few minutes.</p>
            </>
        );
    }

    const { visitors, views, before, steps, homeVisitors } = traffic;
    // Asking is counted from our records, and visitors aren't always counted, so keep it under 100%
    const share = (asked: number, people: number) => (people ? Math.min(1, asked / people) : 0);
    const totals = { visitors: sum(visitors), views: sum(views), requests: sum(requests.current) };
    const earlier = before && { visitors: sum(before.visitors), views: sum(before.views), requests: sum(requests.before ?? []) };

    const figures = {
        visitors: { label: 'Visitors', value: whole(totals.visitors), change: earlier && change(totals.visitors, earlier.visitors), values: visitors, before: before?.visitors, format: whole },
        views: { label: 'Page views', value: whole(totals.views), change: earlier && change(totals.views, earlier.views), values: views, before: before?.views, format: whole },
        requests: { label: 'Booking requests', value: whole(totals.requests), change: earlier && change(totals.requests, earlier.requests), values: requests.current, before: requests.before, format: whole },
        asked: {
            label: 'Asked to book',
            value: finePercent(share(totals.requests, totals.visitors)),
            change: earlier && earlier.visitors > 0 ? share(totals.requests, totals.visitors) - share(earlier.requests, earlier.visitors) : null,
            points: true,
            values: visitors.map((people, i) => share(requests.current[i], people)),
            before: before && requests.before && before.visitors.map((people, i) => share(requests.before![i], people)),
            format: finePercent,
        },
    };
    const shown = figures[picked];
    const beforeLabel = `${periodKey} days before`;
    const isLong = period.unit === 'day' && period.current.length > 7;
    // A share of a few visitors a day swings too much to average by day, so average each part first
    const trend = !isLong ? undefined : picked === 'asked' ? {
        values: weekAverage(requests.current, requests.before ?? undefined).map((asked, i) => share(asked, weekAverage(visitors, before?.visitors)[i])),
        before: before && requests.before && weekAverage(requests.before).map((asked, i) => share(asked, weekAverage(before.visitors)[i])),
    } : { values: weekAverage(shown.values, shown.before ?? undefined), before: shown.before ? weekAverage(shown.before) : null };
    const days = isLong ? averageByWeekday(period.current, visitors) : [];
    const notes = highlights(traffic, days, selectedHome ? [] : homes.map((home) => home.title));

    const was = traffic.stepsBefore;
    const funnel = steps && [
        ...(selectedHome ? [] : [{ label: 'Visited the website', count: totals.visitors, before: was && earlier ? earlier.visitors : undefined }]),
        { label: selectedHome ? 'Viewed this home' : 'Viewed a home', count: homeVisitors, before: was?.home },
        { label: 'Chose dates', count: steps.dates, before: was?.dates },
        { label: 'Opened the request form', count: steps.form, before: was?.form },
        { label: 'Sent a request', count: steps.sent, before: was?.sent },
    ];
    const contacts = [
        steps?.whatsapp ? `${plural(steps.whatsapp, 'visitor')} tapped the WhatsApp button` : '',
        messages ? `${plural(messages, 'message')} came from the contact page` : '',
    ].filter(Boolean);

    return (
        <>
            {filters}

            <section aria-label="Visits over time">
                <FigureTabs figures={figures} picked={picked} onPick={setPicked} />
                {/* A new period starts afresh, as a day picked on a longer one may not be on it */}
                <TrendChart key={`${picked} ${periodKey}`} label={shown.label} keys={period.current} values={shown.values} before={shown.before ?? null} beforeLabel={beforeLabel} format={shown.format} trend={trend} isShare={picked === 'asked'} />
            </section>

            {notes.length > 0 && (
                <section className="mt-12">
                    <h3 className="text-lg font-bold text-ink">What stands out</h3>
                    <ul className="mt-2 divide-y divide-line text-slate-700">
                        {notes.map((note) => <li key={note} className="py-2.5">{note}</li>)}
                    </ul>
                </section>
            )}

            {funnel && (
                <section className="mt-12">
                    <h3 className="text-lg font-bold text-ink">Steps to a booking</h3>
                    <p className="text-sm text-slate-600">How many visitors got to each step, and the share who went on from the one before.</p>
                    <ol className="mt-4 space-y-3">
                        {funnel.map(({ label, count: people, before: earlierPeople }, i) => {
                            const from = i ? funnel[i - 1].count : 0;
                            const rate = i > 0 && from > 0 ? Math.min(1, people / from) : null;
                            const fromBefore = i ? funnel[i - 1].before : 0;
                            const rateBefore = fromBefore && earlierPeople !== undefined ? Math.min(1, earlierPeople / fromBefore) : null;
                            return (
                                <li key={label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 text-sm sm:grid-cols-[190px_minmax(0,1fr)_160px]">
                                    <span className="text-slate-700">{label}</span>
                                    <span className="order-last col-span-2 h-6 sm:order-none sm:col-span-1" aria-hidden="true">
                                        <span className="block h-full min-w-[2px] rounded-r bg-primary" style={{ width: `${Math.min(1, people / Math.max(1, funnel[0].count)) * 100}%` }} />
                                    </span>
                                    <span className="flex items-baseline justify-end text-right tabular-nums text-slate-600">
                                        <strong className="text-ink">{whole(people)}</strong>
                                        <span className="w-12">{rate !== null && percent(rate)}</span>
                                        {was && <span className="w-[72px]">{rate !== null && rateBefore !== null && <Change change={rate - rateBefore} points />}</span>}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                    {contacts.length > 0 && <p className="mt-4 text-sm text-slate-700">{contacts.join(', and ')}.</p>}
                </section>
            )}

            <div className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
                <BarList title="Where they came from" rows={traffic.sources} />
                {!selectedHome && <BarList title="Pages they looked at" rows={traffic.pages} outOf={totals.visitors} />}
                <BarList title="What they used" rows={traffic.devices} />
                <BarList title="Busiest days, average visitors" rows={days} showShare={false} />
                <BarList title="Countries" rows={traffic.countries} />
                <BarList title="Browsers" rows={traffic.browsers} />
            </div>

            <NumbersTable
                caption="Website figures by date"
                fileName={`website-${period.current[0]}-to-${period.current[period.current.length - 1]}`}
                head={[period.unit === 'day' ? 'Day' : 'Month', 'Visitors', 'Page views', 'Booking requests']}
                rows={period.current.map((key, i) => [dateName(key, true).replace(',', ''), String(visitors[i]), String(views[i]), String(requests.current[i])]).reverse()}
            />

            <p className="mt-4 text-sm text-slate-600">
                Someone who comes back another day counts as a new visitor. Visitors who block counting aren&apos;t included, so these figures run a little low.
                {(period.previous ?? period.current)[0] < COUNTING_SINCE.slice(0, period.current[0].length) &&
                    ` Before ${dateName(COUNTING_SINCE)} ${COUNTING_SINCE.slice(0, 4)} your own visits were included, and the steps from choosing dates onwards weren't counted.`}
            </p>
        </>
    );
};

export default WebsiteView;
