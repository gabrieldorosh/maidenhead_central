import axios from 'axios';

/** The reason our server gave for refusing a request, or `fallback` if it gave none (e.g. no connection) */
export const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;
