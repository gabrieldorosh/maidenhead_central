import { parseMoney } from './money';

// What cleaners are paid (#81): a usual rate for each cleaner, which can be
// changed for any single clean. Only a record, nobody is paid through the site.

export const MAX_CLEANER_PAY = 10000;

/** An amount typed by a host. Empty means none; undefined means it isn't valid. */
export function readCleanerPay(value: unknown): number | null | undefined {
    if (value === null || value === '') return null;
    const amount = parseMoney(value);
    return amount === null || amount > MAX_CLEANER_PAY ? undefined : amount;
}

/** Pay for one clean: its own amount if it has one, otherwise the cleaner's usual rate. */
export function payForClean(cleanerId: string | null, ownPay?: number | null, usualPay?: number | null): number | null {
    if (!cleanerId) return null;
    return ownPay ?? usualPay ?? null;
}
