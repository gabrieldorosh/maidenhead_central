import http from 'node:http';

// A stand-in for SumUp's Checkouts API and its payment page (the app reads
// SUMUP_API_URL). Tests steer it:
//   POST /__pay/:id       pay a checkout, as a guest would on SumUp's page
//   POST /__set/:id       change what SumUp reports, e.g. {"amount": 1}
//   POST /__down          {"down": true} makes the API fail
//   GET  /__checkouts     every checkout, newest last

export interface MockCheckout {
    id: string;
    status: string;
    amount: number;
    currency: string;
    checkout_reference: string;
    merchant_code: string;
    description: string;
    redirect_url: string;
    return_url: string;
    hosted_checkout_url: string;
    transactions: { status: string; transaction_code: string }[];
}

export function startMockSumUp(port: number): Promise<http.Server> {
    const checkouts: MockCheckout[] = [];
    let down = false;

    const server = http.createServer(async (req, res) => {
        const send = (status: number, body?: unknown, type = 'application/json') => {
            res.writeHead(status, { 'Content-Type': type });
            res.end(type === 'application/json' ? JSON.stringify(body ?? {}) : String(body));
        };
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw.startsWith('{') ? JSON.parse(raw) : {};
        const [, area, id] = (req.url ?? '').match(/^\/(v0\.1\/checkouts|page|__\w+)(?:\/([\w-]+))?$/) ?? [];
        const checkout = checkouts.find((c) => c.id === id);
        const report = (c: MockCheckout) => fetch(c.return_url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event_type: 'CHECKOUT_STATUS_CHANGED', id: c.id }),
        }).catch(() => undefined);

        if (area === 'v0.1/checkouts') {
            if (down) return send(500, { message: 'down' });
            if (req.headers.authorization !== 'Bearer sup_sk_e2e_placeholder') return send(401);
            if (req.method === 'POST' && !id) {
                if (checkouts.some((c) => c.checkout_reference === body.checkout_reference)) return send(409, { error_code: 'DUPLICATED_CHECKOUT' });
                const newId = `checkout-${checkouts.length + 1}`;
                const made = { ...body, id: newId, status: 'PENDING', transactions: [], hosted_checkout_url: `http://localhost:${port}/page/${newId}` };
                checkouts.push(made);
                return send(201, made);
            }
            if (!checkout) return send(404);
            if (req.method === 'DELETE') {
                if (checkout.status === 'PAID') return send(409);
                checkout.status = 'EXPIRED';
            }
            return send(200, checkout);
        }
        if (area === 'page' && checkout) {
            if (req.method === 'POST') {
                if (raw.includes('decline')) {
                    checkout.status = 'FAILED';
                    await report(checkout);
                    return send(200, '<h1>Payment failed</h1>', 'text/html');
                }
                checkout.status = 'PAID';
                checkout.transactions = [{ status: 'SUCCESSFUL', transaction_code: `T${checkout.id.toUpperCase()}` }];
                await report(checkout);
                return send(200, `<h1>Payment successful</h1><a href="${checkout.redirect_url}">Back to shop</a>`, 'text/html');
            }
            return send(200, `<h1>£${checkout.amount}</h1><form method="post"><button name="do" value="pay">Pay</button><button name="do" value="decline">Decline</button></form>`, 'text/html');
        }
        if (area === '__pay' && checkout) {
            checkout.status = 'PAID';
            checkout.transactions = [{ status: 'SUCCESSFUL', transaction_code: `T${checkout.id.toUpperCase()}` }];
            return send(200, checkout);
        }
        if (area === '__set' && checkout) return send(200, Object.assign(checkout, body));
        if (area === '__down') {
            down = body.down === true;
            return send(200);
        }
        if (area === '__checkouts') return send(200, checkouts);
        send(404);
    });

    return new Promise((resolve) => server.listen(port, () => resolve(server)));
}
