/** Gives up on slow work, e.g. a database that has stopped answering, by throwing */
export async function withinTime<T>(work: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLong = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`No answer in ${ms / 1000} seconds`)), ms); });
    try {
        return await Promise.race([work, tooLong]);
    } finally {
        clearTimeout(timer);
    }
}
