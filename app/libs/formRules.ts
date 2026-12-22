import type { RegisterOptions } from 'react-hook-form';

import { passwordProblem } from './passwordRules';

// Shared field checks whose messages say how to fix the problem.
export const emailRules: RegisterOptions = {
    pattern: {
        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        message: 'Enter an email address like name@example.com',
    },
};

export const newPasswordRules: RegisterOptions = {
    validate: (value) => passwordProblem(String(value ?? '')) ?? true,
};

export const phoneRules: RegisterOptions = {
    pattern: {
        value: /^\+?[\d\s()-]{7,20}$/,
        message: 'Enter a phone number like 07700 900123',
    },
};
