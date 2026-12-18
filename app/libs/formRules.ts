import type { RegisterOptions } from 'react-hook-form';

// Shared field checks whose messages say how to fix the problem.
export const emailRules: RegisterOptions = {
    pattern: {
        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        message: 'Enter an email address like name@example.com',
    },
};

// Matches MIN_PASSWORD_LENGTH in app/api/register/route.ts
export const newPasswordRules: RegisterOptions = {
    minLength: { value: 8, message: 'Use at least 8 characters' },
};

export const phoneRules: RegisterOptions = {
    pattern: {
        value: /^\+?[\d\s()-]{7,20}$/,
        message: 'Enter a phone number like 07700 900123',
    },
};
