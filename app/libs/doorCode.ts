import { createCipheriv, createDecipheriv, createHash, randomBytes, randomInt } from 'crypto';

// Lockbox door codes (#58). The host either lets the site generate one or
// enters the code they set on the lockbox. Codes are stored encrypted with
// DOOR_CODE_SECRET and only shown to the host and, on check-in day once the
// booking is paid, to the guest.

export const GENERATED_CODE_LENGTH = 4;

// Most key lockboxes take 4 digits; codes too easy to guess are skipped.
export function generateDoorCode(length = GENERATED_CODE_LENGTH): string {
    for (;;) {
        let code = '';
        for (let i = 0; i < length; i++) code += String(randomInt(10));
        if (!isWeakCode(code)) return code;
    }
}

function isWeakCode(code: string): boolean {
    if (/^(\d)\1+$/.test(code)) return true; // 0000, 1111
    const digits = code.split('').map(Number);
    const step = digits[1] - digits[0];
    if (Math.abs(step) === 1 && digits.every((d, i) => i === 0 || d - digits[i - 1] === step)) {
        return true; // 1234, 4321
    }
    return false;
}

// Host-entered codes: 3 to 12 letters or digits (spaces and dashes ignored).
export function normaliseDoorCode(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const code = value.replace(/[\s-]/g, '').toUpperCase();
    return /^[A-Z0-9]{3,12}$/.test(code) ? code : null;
}

function key(secret: string | undefined): Buffer {
    if (!secret || secret.length < 16) {
        throw new Error('DOOR_CODE_SECRET is not set (use at least 16 random characters)');
    }
    return createHash('sha256').update(secret).digest();
}

// AES-256-GCM; output is "v1:<iv>:<tag>:<ciphertext>" in base64.
export function encryptDoorCode(code: string, secret = process.env.DOOR_CODE_SECRET): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
    const ciphertext = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return ['v1', iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join(':');
}

export function decryptDoorCode(stored: string, secret = process.env.DOOR_CODE_SECRET): string {
    const [version, iv, tag, ciphertext] = stored.split(':');
    if (version !== 'v1' || !iv || !tag || !ciphertext) {
        throw new Error('Unrecognised door code format');
    }
    const decipher = createDecipheriv('aes-256-gcm', key(secret), Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]).toString('utf8');
}
