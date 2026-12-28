import { describeError, redact, sendAlert } from './alerts';
import prisma from './prismadb';

/**
 * Runs each part of a scheduled job on its own, so one that fails doesn't stop
 * the rest, and notes when the job finished. The hosts are emailed when it
 * starts going wrong, not on every run until it's fixed.
 */
export async function runJob<T extends Record<string, unknown>>(
    id: string,
    parts: { [K in keyof T]: () => Promise<T[K]> },
    now = new Date()
): Promise<Partial<T> & { errors: string[] }> {
    const results: Partial<T> = {};
    const errors: string[] = [];
    for (const name of Object.keys(parts) as (keyof T & string)[]) {
        try {
            results[name] = await parts[name]();
        } catch (error) {
            console.error(`${id} job, ${name}:`, error);
            errors.push(`${name}: ${redact(describeError(error)).slice(0, 300)}`);
        }
    }
    const lastError = errors.join('\n') || null;
    try {
        const before = await prisma.jobRun.findUnique({ where: { id } });
        await prisma.jobRun.upsert({ where: { id }, create: { id, finishedAt: now, lastError }, update: { finishedAt: now, lastError } });
        if (lastError && !before?.lastError) await sendAlert(`The ${id} job had a problem`, errors);
    } catch (error) {
        console.error(`${id} job could not be recorded:`, error);
    }
    return { ...results, errors };
}

/** Runs `work` for each item; one failing doesn't stop the others, but is reported at the end. */
export async function forEachSafely<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
    const errors: unknown[] = [];
    for (const item of items) {
        try {
            await work(item);
        } catch (error) {
            errors.push(error);
        }
    }
    if (errors.length) throw new Error(`${errors.length} of ${items.length} failed. First: ${describeError(errors[0])}`);
}
