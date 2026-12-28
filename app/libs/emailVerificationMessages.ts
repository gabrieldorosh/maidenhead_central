// Shared with the login form, so kept apart from the server-only code

// Thrown from sign-in when the email or password is wrong
export const WRONG_LOGIN_ERROR = 'Invalid credentials';

// Thrown from sign-in when an email-and-password account isn't verified yet
export const EMAIL_NOT_VERIFIED_ERROR =
    "Please confirm your email first. We've sent you a link; check your inbox and spam folder.";

// Thrown instead when the confirmation email couldn't be sent
export const VERIFICATION_EMAIL_FAILED_ERROR =
    "Please confirm your email first, but we couldn't send the confirmation email just now. Please try again in a few minutes.";

export const VERIFICATION_ERRORS: readonly string[] = [EMAIL_NOT_VERIFIED_ERROR, VERIFICATION_EMAIL_FAILED_ERROR];
