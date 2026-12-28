import { Resend } from 'resend';

import { isDemoMode } from './demo';

// Every email the site sends goes through here. On the live site that is
// Resend. In the demo (DEMO_MODE=true) nothing is sent: emails are saved to
// the DemoEmail collection and shown at /demo/emails.

type SendPayload = Parameters<Resend['emails']['send']>[0];
type SendResult = Awaited<ReturnType<Resend['emails']['send']>>;

export interface Mailer {
    emails: {
        send: (payload: SendPayload) => Promise<SendResult>;
        // Missing in the demo, which can't schedule: emails there go when they're due
        cancel?: Resend['emails']['cancel'];
        get?: Resend['emails']['get'];
    };
}

const asList = (value: unknown): string[] =>
    (Array.isArray(value) ? value : value ? [value] : []).map((item) => String(item));

async function saveDemoEmail(payload: SendPayload): Promise<SendResult> {
    const { default: prisma } = await import('./prismadb');
    const fields = payload as unknown as Record<string, unknown>;
    try {
        const saved = await prisma.demoEmail.create({
            data: {
                // The demo may have no sender address set
                from: String(fields.from ?? '').includes('<undefined>')
                    ? 'Maidenhead Central (demo) <demo@demo.maidenhead.test>'
                    : String(fields.from ?? ''),
                to: asList(fields.to),
                cc: asList(fields.cc),
                bcc: asList(fields.bcc),
                replyTo: asList(fields.replyTo),
                subject: String(fields.subject ?? ''),
                html: typeof fields.html === 'string' ? fields.html : null,
                text: typeof fields.text === 'string' ? fields.text : null,
            },
        });
        return { data: { id: saved.id }, error: null, headers: null } as SendResult;
    } catch (error) {
        console.error('Demo email could not be saved:', error);
        return {
            data: null,
            error: { name: 'application_error', message: 'Demo email could not be saved', statusCode: 500 },
            headers: null,
        } as unknown as SendResult;
    }
}

export function createMailer(): Mailer {
    if (isDemoMode()) {
        return { emails: { send: saveDemoEmail } };
    }
    return new Resend(process.env.RESEND_API_KEY);
}
