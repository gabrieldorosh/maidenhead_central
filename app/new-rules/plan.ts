import type { HouseCharge } from '../libs/houseRules';

interface Additions {
    access?: { after: string; line: string };
    rules: { heading: string; line: string }[];
    charges: HouseCharge[];
}

export const HOMES: { id: string; name: string; path: string; add: Additions }[] = [
    {
        id: '6767152367163c0d2200739c', name: 'Stonefield Park', path: '/listings/stonefield-park',
        add: { rules: [{ heading: 'In the house', line: 'No BBQs and no loud parties.' }], charges: [] },
    },
    {
        id: '67670d6dbb29f3bad8b4e856', name: 'High Town Road', path: '/listings/high-town-road',
        add: {
            access: {
                after: 'You enter through the door at the back of the house.',
                line: 'There are no steps at that door, but the doorway is raised, so it is like going up one step.',
            },
            rules: [{ heading: 'Noise', line: 'Please keep noise down outside after 10pm, and inside after 11pm.' }],
            charges: [{ item: 'Charging an electric car', cost: '£30 a day, plus the cost of the electricity' }],
        },
    },
    {
        id: '6766c2f0578a4d1595f78468', name: 'Edith Road', path: '/listings/edith-road',
        add: { rules: [{ heading: 'Noise', line: 'Quiet hours are from 11pm to 7am.' }], charges: [] },
    },
];

interface Current {
    accessNotes: string | null;
    guestInfo: { houseRules: string | null; charges: HouseCharge[] } | null;
}

const lines = (text?: string | null) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);

// The line goes last under its heading. A new heading goes before "Before you leave".
function addRule(rules: string[], heading: string, line: string): string[] {
    const isHeading = (text: string) => text.startsWith('#');
    const titled = (title: string) => rules.findIndex((text) => isHeading(text) && text.replace(/^#+\s*/, '') === title);
    const start = titled(heading);
    if (start === -1) {
        const leaving = titled('Before you leave');
        return rules.toSpliced(leaving === -1 ? rules.length : leaving, 0, `## ${heading}`, line);
    }
    const next = rules.findIndex((text, i) => i > start && isHeading(text));
    return rules.toSpliced(next === -1 ? rules.length : next, 0, line);
}

// What to save for one home: everything there now, plus the lines it doesn't have yet
export function planHome(current: Current, { access, rules, charges }: Additions) {
    const listing: { accessNotes?: string } = {};
    const info: { houseRules?: string; charges?: HouseCharge[] } = {};
    const summary: string[] = [];

    const notes = lines(current.accessNotes);
    if (access && !notes.includes(access.line)) {
        // After the line about the door, or first if that line has changed
        listing.accessNotes = notes.toSpliced(notes.indexOf(access.after) + 1, 0, access.line).join('\n');
        summary.push(`Access: ${access.line}`);
    }

    const before = lines(current.guestInfo?.houseRules);
    const newRules = rules.filter(({ line }) => !before.includes(line));
    if (newRules.length > 0) {
        info.houseRules = newRules.reduce((all, { heading, line }) => addRule(all, heading, line), before).join('\n');
        summary.push(...newRules.map(({ line }) => `House rule: ${line}`));
    }

    const costs = current.guestInfo?.charges ?? [];
    const newCharges = charges.filter(({ item }) => !costs.some((charge) => charge.item === item));
    if (newCharges.length > 0) {
        info.charges = [...costs, ...newCharges];
        summary.push(...newCharges.map(({ item, cost }) => `Charge: ${item}, ${cost}`));
    }
    return { listing, info, summary };
}
