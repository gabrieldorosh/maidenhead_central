import { AddressedHome, Period, sum, Traffic, TrafficRow } from './traffic';

// Made-up visitor figures for the demo site, the same each time for a given day

function visitorsOn(key: string): number {
    if (key.length === 7) return 300 + (Number(key.slice(5)) * 37) % 140;
    const date = new Date(`${key}T00:00:00Z`);
    const day = Math.floor(date.getTime() / 86_400_000);
    const weekend = [0, 5, 6].includes(date.getUTCDay()) ? 5 : 0;
    return 8 + weekend + ((day * 7919) % 11) + Math.round(3 * Math.sin(day / 9));
}

const split = (total: number, parts: [string, number][]): TrafficRow[] =>
    parts.map(([label, share]) => ({ label, visitors: Math.round(total * share) })).filter((row) => row.visitors > 0);

export function demoTraffic(period: Period, homes: AddressedHome[], home: AddressedHome | null): Traffic {
    const shareOf = (h: AddressedHome) => 0.34 - 0.09 * homes.indexOf(h);
    const scale = home ? shareOf(home) : 1;
    const visitors = (keys: string[]) => keys.map((key) => Math.round(visitorsOn(key) * scale));
    const views = (keys: string[]) => visitors(keys).map((count, i) => Math.round(count * (home ? 1.3 : 2.4 + (i % 4) * 0.2)));
    const current = visitors(period.current);
    const total = sum(current);
    const homeVisitors = home ? total : Math.round(total * 0.58);

    return {
        visitors: current,
        views: views(period.current),
        before: period.previous && {
            visitors: visitors(period.previous).map((count) => Math.round(count * 0.82)),
            views: views(period.previous).map((count) => Math.round(count * 0.78)),
        },
        homeVisitors,
        steps: {
            dates: Math.round(homeVisitors * 0.31), form: Math.round(homeVisitors * 0.12),
            sent: Math.round(homeVisitors * 0.045), whatsapp: Math.round(homeVisitors * 0.03),
        },
        sources: split(total, [['Google', 0.41], ['Direct or unknown', 0.27], ['Instagram', 0.16], ['Facebook', 0.07], ['Airbnb', 0.05], ['Bing', 0.03]]),
        pages: home
            ? [{ label: home.title, visitors: total }]
            : [
                ...split(total, [['Home page', 0.74], ['FAQs', 0.09], ['About us', 0.07], ['Contact us', 0.05]]),
                ...homes.flatMap((h) => split(total, [[h.title, shareOf(h)]])),
            ].sort((a, b) => b.visitors - a.visitors),
        devices: split(total, [['Phone', 0.68], ['Computer', 0.27], ['Tablet', 0.05]]),
        countries: split(total, [['United Kingdom', 0.83], ['United States', 0.05], ['Ireland', 0.04], ['Germany', 0.03], ['France', 0.02]]),
    };
}
