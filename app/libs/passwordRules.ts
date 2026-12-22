// What a new password must be. Shared by the forms and the server.
export const MIN_PASSWORD_LENGTH = 10;

// Long enough, but among the first things anyone would try
const COMMON = [
    'password', 'passw0rd', 'qwerty', 'qwertyuiop', 'letmein', 'welcome', 'iloveyou', 'football', 'liverpool',
    'arsenal', 'chelsea', 'maidenhead', 'maidenheadcentral', 'airbnb', 'admin', 'administrator', 'abc', 'changeme',
];

/** Why this password can't be used, or null if it can. */
export function passwordProblem(password: string, email?: string | null): string | null {
    if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters`;
    if (password.length > 200) return 'Use a shorter password';
    const lower = password.toLowerCase();
    // "Password123!" is still "password": ignore the digits and symbols people add
    const words = lower.replace(/[^a-z0]/g, '').replace(/^0+|0+$/g, '');
    const allDigits = /^[\d\s.-]+$/.test(password);
    const name = email?.split('@')[0].toLowerCase();
    if (allDigits || new Set(lower).size < 4 || COMMON.includes(words) || (name && name.length > 3 && lower.replace(/[\d\W_]+$/, '') === name)) {
        return 'That password is easy to guess. Try three random words';
    }
    return null;
}
