import { textLines } from './homeRooms';

// House rules are one text box: a rule per line, and lines starting with ## are
// headings. What things cost is a list of its own, shown as a table.
export interface HouseCharge {
    item: string; // e.g. "Early check-in"
    cost: string; // as the host words it, e.g. "£20 an hour"
}

export interface RuleGroup {
    heading: string | null;
    rules: string[];
}

export const MAX_CHARGES = 15;
const MAX_ITEM = 100;
const MAX_COST = 60;

export function ruleGroups(text?: string | null): RuleGroup[] {
    const groups: RuleGroup[] = [];
    for (const line of textLines(text)) {
        const heading = /^#+\s*(.*)$/.exec(line);
        if (heading) {
            groups.push({ heading: heading[1] || null, rules: [] });
        } else {
            if (groups.length === 0) groups.push({ heading: null, rules: [] });
            groups[groups.length - 1].rules.push(line);
        }
    }
    return groups.filter(({ rules }) => rules.length > 0);
}

// Nothing when the host hasn't said
export const petsLabel = (petsAllowed?: boolean | null) =>
    petsAllowed === true ? 'Pets are welcome' : petsAllowed === false ? 'No pets' : null;

// For saving: rows left empty are dropped, and half-filled ones are refused
export function validateCharges(input: unknown): { ok: true; charges: HouseCharge[] } | { ok: false; error: string } {
    if (!Array.isArray(input)) return { ok: false, error: 'Charges must be a list' };
    const charges: HouseCharge[] = [];
    for (const raw of input) {
        const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const item = typeof row.item === 'string' ? row.item.trim() : '';
        const cost = typeof row.cost === 'string' ? row.cost.trim() : '';
        if (!item && !cost) continue;
        if (!item || !cost) return { ok: false, error: `Fill in both boxes for the charge "${item || cost}"` };
        if (item.length > MAX_ITEM || cost.length > MAX_COST) return { ok: false, error: `Shorten the charge "${item.slice(0, 40)}"` };
        charges.push({ item, cost });
    }
    if (charges.length > MAX_CHARGES) return { ok: false, error: `Up to ${MAX_CHARGES} charges` };
    return { ok: true, charges };
}
