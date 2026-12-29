// Shared with the login form, so kept apart from the server-only code

export const LOGIN_CODE_LENGTH = 6;

// Thrown from sign-in after a host's right password: the form asks for the code
export const LOGIN_CODE_SENT = 'LoginCodeSent';
// The same, when one went out less than a minute ago; that code still works
export const LOGIN_CODE_RECENT = 'LoginCodeRecent';

export const WRONG_LOGIN_CODE = 'LoginCodeWrong';
export const LOGIN_CODE_EXPIRED = 'LoginCodeExpired';

export const LOGIN_CODE_NOT_SENT_ERROR = "We couldn't email your login code just now. Please try again in a minute.";
