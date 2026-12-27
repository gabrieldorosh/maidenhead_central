// SumUp's Checkouts API, with its hosted payment page (card, Apple Pay and
// Google Pay): https://developer.sumup.com/online-payments/checkouts/hosted-checkout/

type Env = Record<string, string | undefined>;

interface SumUpConfig {
    apiKey: string;
    merchantCode: string;
    baseUrl: string;
}

export function getSumUpConfig(env: Env = process.env): SumUpConfig | null {
    const apiKey = env.SUMUP_API_KEY?.trim();
    const merchantCode = env.SUMUP_MERCHANT_CODE?.trim();
    if (!apiKey || !merchantCode) return null;
    // Tests use a local stand-in. Anywhere else is ignored, so the key only goes to SumUp.
    const local = env.SUMUP_API_URL?.trim();
    const baseUrl = local && /^http:\/\/localhost:\d+$/.test(local) ? local : 'https://api.sumup.com';
    return { apiKey, merchantCode, baseUrl };
}

/** Card payments are offered once the SumUp key and merchant code are set. */
export const cardPaymentsOn = (env: Env = process.env): boolean => getSumUpConfig(env) !== null;

export interface SumUpCheckout {
    id: string;
    status: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED';
    amount: number;
    currency: string;
    checkout_reference: string;
    merchant_code: string;
    hosted_checkout_url?: string;
    transaction_code?: string;
    transactions?: { status?: string; transaction_code?: string }[];
}

export class SumUpError extends Error {
    constructor(public status: number, action: string) {
        super(`SumUp ${action} failed with ${status}`);
    }
}

async function call(action: string, method: string, path: string, body?: object): Promise<Response> {
    const config = getSumUpConfig();
    if (!config) throw new Error('SumUp is not set up');
    const response = await fetch(`${config.baseUrl}/v0.1/checkouts${path}`, {
        method,
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new SumUpError(response.status, action);
    return response;
}

export async function createCheckout(details: {
    reference: string;
    amount: number;
    description: string;
    validUntil: Date;
    redirectUrl: string;
    returnUrl: string;
}): Promise<SumUpCheckout> {
    const response = await call('create checkout', 'POST', '', {
        checkout_reference: details.reference,
        amount: details.amount,
        currency: 'GBP',
        merchant_code: getSumUpConfig()?.merchantCode,
        description: details.description,
        valid_until: details.validUntil.toISOString(),
        redirect_url: details.redirectUrl, // where the guest goes afterwards
        return_url: details.returnUrl, // where SumUp reports changes
        hosted_checkout: { enabled: true },
    });
    return response.json();
}

/** The checkout as SumUp has it now, or null if it no longer exists. */
export async function getCheckout(id: string): Promise<SumUpCheckout | null> {
    try {
        return await (await call('read checkout', 'GET', `/${encodeURIComponent(id)}`)).json();
    } catch (error) {
        if (error instanceof SumUpError && error.status === 404) return null;
        throw error;
    }
}

/** Closes a checkout so it can't be paid. SumUp refuses once it has been processed. */
export async function deactivateCheckout(id: string): Promise<void> {
    await call('close checkout', 'DELETE', `/${encodeURIComponent(id)}`);
}
