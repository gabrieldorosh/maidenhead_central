import { AddressedHome, Period, sum, Traffic } from './traffic';
import { CountRow, withBefore } from './trends';

// Made-up visitor figures for the demo site, the same each time for a given day

function visitorsOn(key: string): number {
    if (key.length === 7) return 300 + (Number(key.slice(5)) * 37) % 140;
    const date = new Date(`${key}T00:00:00Z`);
    const day = Math.floor(date.getTime() / 86_400_000);
    const weekend = [0, 5, 6].includes(date.getUTCDay()) ? 5 : 0;
    return 8 + weekend + ((day * 7919) % 11) + Math.round(3 * Math.sin(day / 9));
}

type Part = [label: string, share: number, before: number]; // shares of visitors, now and in the period before

const split = (total: number, before: number | null, parts: Part[]): CountRow[] => {
    const rows = (of: number, which: 1 | 2) => parts
        .map((part) => ({ label: part[0], count: Math.round(of * part[which]) }))
        .filter((row) => row.count > 0)
        .sort((a, b) => b.count - a.count);
    return withBefore(rows(total, 1), before === null ? null : rows(before, 2));
};

export function demoTraffic(period: Period, homes: AddressedHome[], home: AddressedHome | null): Traffic {
    const shareOf = (h: AddressedHome) => 0.34 - 0.09 * homes.indexOf(h);
    const scale = home ? shareOf(home) : 1;
    const visitors = (keys: string[], growth = 1) => keys.map((key) => Math.round(visitorsOn(key) * scale * growth));
    const views = (counts: number[]) => counts.map((count, i) => Math.round(count * (home ? 1.3 : 2.4 + (i % 4) * 0.2)));
    const current = visitors(period.current);
    const earlier = period.previous && visitors(period.previous, 0.82);
    const total = sum(current);
    const totalBefore = earlier && sum(earlier);
    const homeVisitors = home ? total : Math.round(total * 0.58);
    const homeBefore = totalBefore === null ? 0 : home ? totalBefore : Math.round(totalBefore * 0.55);
    const steps = (people: number, [dates, form, sent, whatsapp]: number[]) => ({
        dates: Math.round(people * dates), form: Math.round(people * form), sent: Math.round(people * sent), whatsapp: Math.round(people * whatsapp),
    });

    return {
        visitors: current,
        views: views(current),
        before: earlier && { visitors: earlier, views: views(earlier) },
        homeVisitors,
        steps: steps(homeVisitors, [0.31, 0.12, 0.045, 0.03]),
        stepsBefore: earlier && { ...steps(homeBefore, [0.27, 0.11, 0.04, 0.025]), home: homeBefore },
        sources: split(total, totalBefore, [
            ['Google', 0.41, 0.44], ['Direct or unknown', 0.27, 0.31], ['Instagram', 0.16, 0.07], ['Facebook', 0.07, 0.11], ['Airbnb', 0.05, 0.05], ['Bing', 0.03, 0.02],
        ]),
        pages: split(total, totalBefore, [
            ['Home page', 0.74, 0.76], ...homes.map((h, i): Part => [h.title, shareOf(h), shareOf(h) + [-0.04, 0.03, 0.02][i % 3]]),
            ['FAQs', 0.09, 0.08], ['About us', 0.07, 0.09], ['Contact us', 0.05, 0.05],
        ]),
        devices: split(total, totalBefore, [['Phone', 0.68, 0.64], ['Computer', 0.27, 0.31], ['Tablet', 0.05, 0.05]]),
        browsers: split(total, totalBefore, [['Safari', 0.52, 0.5], ['Chrome', 0.34, 0.36], ['Edge', 0.08, 0.08], ['Firefox', 0.04, 0.05]]),
        countries: split(total, totalBefore, [['United Kingdom', 0.83, 0.85], ['United States', 0.05, 0.05], ['Ireland', 0.04, 0.03], ['Germany', 0.03, 0.03], ['France', 0.02, 0.02]]),
    };
}
