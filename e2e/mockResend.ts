import http from 'node:http';

// A stand-in for the Resend API (the app reads RESEND_BASE_URL), so tests
// can check which emails were sent without sending any.
//   POST /emails        what the app calls
//   POST /emails/:id/cancel, GET /emails/:id   for scheduled emails
//   GET  /__emails      every email received so far (for tests)
//   DELETE /__emails    clear
//   POST /__outage/on   refuse every email until /__outage/off

export interface SentEmail {
    from: string;
    to: string[];
    subject: string;
    html: string;
    reply_to?: string[];
    scheduled_at?: string;
    cancelled?: boolean;
}

export function startMockResend(port: number): Promise<http.Server> {
    const emails: SentEmail[] = [];
    let outage = false;

    const server = http.createServer((req, res) => {
        const send = (status: number, body: unknown) => {
            res.writeHead(status, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(body));
        };

        if (req.url === '/__emails' && req.method === 'GET') return send(200, emails);
        if (req.url === '/__emails' && req.method === 'DELETE') {
            emails.length = 0;
            return send(200, { ok: true });
        }
        if (req.url?.startsWith('/__outage/')) {
            outage = req.url.endsWith('/on');
            return send(200, { outage });
        }
        if (outage) return send(503, { name: 'application_error', message: 'Resend is down (test)' });
        const one = req.url?.match(/^\/emails\/mock-(\d+)(\/cancel)?$/);
        const email = one && emails[Number(one[1]) - 1];
        if (email) {
            if (one[2] && req.method === 'POST') email.cancelled = true;
            return send(200, { object: 'email', id: `mock-${one[1]}`, last_event: email.cancelled ? 'canceled' : 'delivered' });
        }
        if (req.url === '/emails' && req.method === 'POST') {
            let raw = '';
            req.on('data', (chunk) => (raw += chunk));
            req.on('end', () => {
                const email = JSON.parse(raw || '{}');
                emails.push({ ...email, to: [].concat(email.to ?? []) });
                send(200, { id: `mock-${emails.length}` });
            });
            return;
        }
        send(404, { message: 'not found' });
    });

    return new Promise((resolve) => server.listen(port, () => resolve(server)));
}
