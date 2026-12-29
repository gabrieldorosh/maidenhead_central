// How quickly booking requests get an answer, told to guests on the booking
// form and the contact page. Pure, so it can be tested without a database.

const HOUR = 60 * 60 * 1000;

export const ENOUGH_ANSWERS = 5; // fewer than this is too few to call "usually"
export const LATEST_REQUESTS = 20; // only recent ones, so the figure keeps up
const USUALLY = 0.8; // the share of requests answered within the time we give

const STEPS: [hours: number, words: string][] = [
    [1, 'an hour'], [3, '3 hours'], [6, '6 hours'], [12, '12 hours'], [24, 'a day'], [48, '2 days'], [72, '3 days'],
];

export interface AnsweredRequest {
    status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
    createdAt: Date;
    answeredAt?: Date | null; // when it was accepted or declined
    decidedAt?: Date | null; // the latest decision, so a cancellation replaces it
}

/** Booked by one of us to try the site. A host's own choice wins; otherwise it goes by the email address. */
export function isPractice(request: { practice?: boolean | null; guestEmail: string }, teamEmails: Set<string>): boolean {
    return request.practice ?? teamEmails.has(request.guestEmail.trim().toLowerCase());
}

// How long the guest waited. Null when that isn't known, or it's too soon to say.
function waited({ status, createdAt, answeredAt, decidedAt }: AnsweredRequest, now: Date): number | null {
    // Requests from before answeredAt was kept
    const answered = answeredAt ?? (status === 'ACCEPTED' || status === 'DECLINED' ? decidedAt : null);
    if (answered) return Math.max(0, answered.getTime() - createdAt.getTime());
    // One left unanswered for over a day counts against us, or the figure would flatter
    const soFar = now.getTime() - createdAt.getTime();
    return status === 'PENDING' && soFar > 24 * HOUR ? soFar : null;
}

/** The sentence guests see. `requests`: real ones only, newest first. */
export function replyTimeSentence(requests: AnsweredRequest[], now: Date): string {
    const waits = requests.map((request) => waited(request, now)).filter((wait) => wait !== null)
        .slice(0, LATEST_REQUESTS).sort((a, b) => a - b);
    if (waits.length < ENOUGH_ANSWERS) return REPLY_TIME_AIM;
    const usual = waits[Math.ceil(waits.length * USUALLY) - 1];
    const step = STEPS.find(([hours]) => usual <= hours * HOUR);
    return step ? `We usually answer booking requests within ${step[1]}.` : 'We reply as soon as we can.';
}

export const REPLY_TIME_AIM = 'We aim to reply within a day.';
