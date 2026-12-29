/** Whether this could be a database id. Asking the database for anything else throws. */
export const isObjectId = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
