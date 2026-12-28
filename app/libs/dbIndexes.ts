import prisma from './prismadb';

// The database's indexes, as listed in prisma/schema.prisma (a test checks they
// match). Vercel never runs "prisma db push", so without this the live
// database could be missing some, including the ones that stop two accounts
// sharing an email address.
export const INDEXES: Record<string, { fields: string[]; unique?: true }[]> = {
    User: [{ fields: ['email'], unique: true }],
    PasswordResetToken: [{ fields: ['tokenHash'], unique: true }, { fields: ['userId'] }],
    LoginAttempt: [{ fields: ['emailHash', 'createdAt'] }, { fields: ['ipHash', 'createdAt'] }],
    Review: [{ fields: ['listingId', 'createdAt'] }],
    Enquiry: [{ fields: ['email', 'createdAt'] }, { fields: ['createdAt'] }],
    EmailVerificationToken: [{ fields: ['tokenHash'], unique: true }, { fields: ['userId'] }],
    SiteSettings: [{ fields: ['key'], unique: true }],
    CleanAssignment: [{ fields: ['key'], unique: true }, { fields: ['cleanerId', 'date'] }],
    CleanerScheduleSnapshot: [{ fields: ['userId'], unique: true }],
    Account: [{ fields: ['provider', 'providerAccountId'], unique: true }],
    ListingCalendarFeed: [{ fields: ['listingId'] }],
    ListingGuestInfo: [{ fields: ['listingId'], unique: true }],
    Reservation: [{ fields: ['listingId', 'icalUid'] }, { fields: ['listingId', 'endDate'] }],
    BookingRequest: [{ fields: ['listingId', 'status'] }, { fields: ['status', 'startDate'] }],
    DemoEmail: [{ fields: ['createdAt'] }],
};

// Named as Prisma names them, so "prisma db push" sees them as its own
const indexSpec = (model: string, { fields, unique }: { fields: string[]; unique?: true }) => ({
    key: Object.fromEntries(fields.map((field) => [field, 1])),
    name: `${model}_${fields.join('_')}_${unique ? 'key' : 'idx'}`,
    ...(unique ? { unique: true } : {}),
});

const DAY_MS = 24 * 60 * 60 * 1000;
const JOB = 'indexes';

/** Creates any missing index, at most once a day. Existing ones are left alone, and no data changes. */
export async function ensureIndexes(now = new Date()): Promise<'checked' | 'recent'> {
    const last = await prisma.jobRun.findUnique({ where: { id: JOB } });
    if (last && now.getTime() - last.finishedAt.getTime() < DAY_MS) return 'recent';

    const failed: string[] = [];
    for (const [model, indexes] of Object.entries(INDEXES)) {
        for (const index of indexes) {
            const spec = indexSpec(model, index);
            try {
                await prisma.$runCommandRaw({ createIndexes: model, indexes: [spec] });
            } catch (error) {
                // Error text can quote the clashing values, so only the name is passed on
                console.error(`Could not create ${spec.name}:`, error);
                failed.push(spec.name);
            }
        }
    }
    const lastError = failed.length ? `Missing: ${failed.join(', ')}` : null;
    await prisma.jobRun.upsert({ where: { id: JOB }, create: { id: JOB, finishedAt: now, lastError }, update: { finishedAt: now, lastError } });
    if (lastError) throw new Error(lastError);
    return 'checked';
}
