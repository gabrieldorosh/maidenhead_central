import axios from 'axios';

/** The reason our server gave for refusing a request, or `fallback` if it gave none (e.g. no connection) */
export const errorMessage = (error: unknown, fallback: string): string =>
    (axios.isAxiosError<{ error?: string }>(error) && error.response?.data?.error) || fallback;

/** The code our server gave, for refusals the page does something about */
export const errorCode = (error: unknown): string | undefined =>
    axios.isAxiosError<{ code?: string }>(error) ? error.response?.data?.code : undefined;
