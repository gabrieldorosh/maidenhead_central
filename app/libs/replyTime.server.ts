import { getSavedNotificationEmails } from './notificationEmails.server';
import prisma from './prismadb';
import { isPractice, REPLY_TIME_AIM, replyTimeSentence } from './replyTime';

const YEAR = 365 * 24 * 60 * 60 * 1000;

/** Addresses of the hosts and cleaners, whose own requests are practice ones. */
export async function getTeamEmails(): Promise<Set<string>> {
    const [team, notified] = await Promise.all([
        prisma.user.findMany({ where: { OR: [{ role: { in: ['admin', 'cleaner'] } }, { listings: { some: {} } }] }, select: { email: true } }),
        getSavedNotificationEmails(),
    ]);
    return new Set(
        [...team.map(({ email }) => email ?? ''), ...notified, ...(process.env.ADMIN_EMAILS || '').split(',')]
            .map((email) => email.trim().toLowerCase())
            .filter(Boolean)
    );
}

// For guest pages: a problem working it out only means the plain wording
export async function getReplyTime(now = new Date()): Promise<string> {
    try {
        const [requests, teamEmails] = await Promise.all([
            prisma.bookingRequest.findMany({
                where: { createdAt: { gte: new Date(now.getTime() - YEAR) } },
                select: { status: true, createdAt: true, answeredAt: true, decidedAt: true, practice: true, guestEmail: true },
                orderBy: { createdAt: 'desc' },
                take: 100,
            }),
            getTeamEmails(),
        ]);
        return replyTimeSentence(requests.filter((request) => !isPractice(request, teamEmails)), now);
    } catch (error) {
        console.error('Could not work out the reply time', error);
        return REPLY_TIME_AIM;
    }
}
