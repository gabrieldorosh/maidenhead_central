import { isDemoMode } from './demo';
import { whatsappNumber } from './whatsapp';

// Texts to guests, sent with The SMS Works (https://thesmsworks.co.uk/developers).
// Off until SMS_WORKS_TOKEN is set; see docs/door-code-texts.md. The demo never
// sends any: they're kept with its emails at /demo/emails.

type Env = Record<string, string | undefined>;

// What a guest's phone shows as the sender: 4 to 11 letters and numbers, no
// spaces. Nobody can reply to a name.
export const TEXT_SENDER = 'MhdCentral';
// The network gives up after this many minutes, so an old code never turns up days later
const VALID_FOR_MINUTES = 12 * 60;

export function getSmsWorksConfig(env: Env = process.env): { token: string; baseUrl: string } | null {
    const token = env.SMS_WORKS_TOKEN?.trim();
    if (!token) return null;
    // Tests use a local stand-in. Anywhere else is ignored, so the token only goes to The SMS Works.
    const local = env.SMS_WORKS_API_URL?.trim();
    const baseUrl = local && /^http:\/\/localhost:\d+$/.test(local) ? local : 'https://api.thesmsworks.co.uk';
    return { token, baseUrl };
}

/** Whether guests are texted their door code. */
export const textsOn = (env: Env = process.env): boolean => isDemoMode(env) || getSmsWorksConfig(env) !== null;

/**
 * A UK mobile number as "447700900123", or null. Other countries' numbers cost
 * more, aren't refunded and can need the sender's name registered first, so
 * those guests only get the email.
 */
export function ukMobile(raw: string | null | undefined): string | null {
    const number = whatsappNumber(raw);
    return number && /^447[1-57-9]\d{8}$/.test(number) ? number : null;
}

async function call(method: string, path: string, body?: object): Promise<Record<string, unknown>> {
    const config = getSmsWorksConfig();
    if (!config) throw new Error('The SMS Works is not set up');
    const response = await fetch(`${config.baseUrl}/v1${path}`, {
        method,
        headers: { Authorization: config.token, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
    });
    const data = await response.json().catch(() => ({}));
    // Only the error's number: its message could repeat the text, which holds a door code
    if (!response.ok) throw new Error(`The SMS Works answered ${response.status}${data?.errorCode ? ` (error ${data.errorCode})` : ''}`);
    return data;
}

/** Sends one text and returns its id. Throws if it couldn't be sent. */
export async function sendText(to: string, content: string): Promise<string> {
    if (isDemoMode()) {
        const { default: prisma } = await import('./prismadb');
        const saved = await prisma.demoEmail.create({ data: { from: TEXT_SENDER, to: [to], subject: 'Text message', text: content } });
        return saved.id;
    }
    const { messageid } = await call('POST', '/message/send', { sender: TEXT_SENDER, destination: to, content, validity: VALID_FOR_MINUTES });
    if (!messageid) throw new Error('The SMS Works gave no message id');
    return String(messageid);
}

/** SENT (still on its way), DELIVERED, UNDELIVERABLE, EXPIRED or REJECTED. */
export async function getTextStatus(id: string): Promise<string> {
    if (isDemoMode()) return 'DELIVERED';
    return String((await call('GET', `/messages/${encodeURIComponent(id)}`)).status ?? '');
}
