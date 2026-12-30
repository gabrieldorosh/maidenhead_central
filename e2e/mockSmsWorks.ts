import http from 'node:http';

// A stand-in for The SMS Works' API (the app reads SMS_WORKS_API_URL):
//   GET  /__texts   every text sent, newest last
//   POST /__set     {"status": "DELIVERED"} for the texts so far, or {"down": true}

export interface MockText {
    messageid: string;
    status: string;
    sender: string;
    destination: string;
    content: string;
}

export function startMockSmsWorks(port: number): Promise<http.Server> {
    const texts: MockText[] = [];
    let down = false;

    const server = http.createServer(async (req, res) => {
        const send = (status: number, body: unknown = {}) => {
            res.writeHead(status, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(body));
        };
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw ? JSON.parse(raw) : {};

        if (req.url === '/__texts') return send(200, texts);
        if (req.url === '/__set') {
            if (body.status) texts.forEach((text) => { text.status = body.status; });
            if (typeof body.down === 'boolean') down = body.down;
            return send(200);
        }
        if (down) return send(500, { message: 'down' });
        if (req.headers.authorization !== 'sms-e2e-placeholder') return send(401, { message: 'no', errorCode: 4011 });
        if (req.method === 'POST' && req.url === '/v1/message/send') {
            const text = { ...body, messageid: `text-${texts.length + 1}`, status: 'SENT' };
            texts.push(text);
            return send(201, { messageid: text.messageid, status: 'SENT', credits: 100, creditsUsed: 1 });
        }
        const found = texts.find((text) => req.url === `/v1/messages/${text.messageid}`);
        return found ? send(200, found) : send(404, { message: 'not found' });
    });

    return new Promise((resolve) => server.listen(port, () => resolve(server)));
}
