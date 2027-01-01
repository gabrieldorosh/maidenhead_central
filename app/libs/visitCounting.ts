import { track } from '@vercel/analytics';

// The steps towards a booking that we count, with Vercel Web Analytics. Only
// the step and the home are sent: never names, dates or messages. The names
// are what Vercel stores, so changing one starts its count again.
export const STEP = {
    dates: 'Chose dates',
    form: 'Opened request form',
    sent: 'Sent request',
    whatsapp: 'Tapped WhatsApp',
} as const;

export type Step = keyof typeof STEP;

export function countStep(step: Step, homeId?: string) {
    track(STEP[step], homeId ? { home: homeId } : undefined);
}

// Visitors can turn counting off on the privacy page. UK rules let a site
// count visits without asking first as long as they can.
const OFF_KEY = 'visit-counting-off';

export function isCountingOff(): boolean {
    try {
        return localStorage.getItem(OFF_KEY) !== null;
    } catch {
        return false; // storage is blocked, so a choice can't be kept
    }
}

/** False when the browser wouldn't keep the choice. */
export function setCountingOff(off: boolean): boolean {
    try {
        if (off) localStorage.setItem(OFF_KEY, '1');
        else localStorage.removeItem(OFF_KEY);
        return true;
    } catch {
        return false;
    }
}
