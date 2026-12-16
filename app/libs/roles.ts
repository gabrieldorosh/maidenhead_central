// User roles (#61). Admins manage properties, bookings and the team.
// Cleaners see the cleaning schedule for the properties they're assigned to.
// ADMIN_EMAILS (see admin.ts) still works, so you can't lock yourself out.

export const ROLES = ['admin', 'cleaner'] as const;

export type Role = (typeof ROLES)[number];

export function isRole(value: unknown): value is Role {
    return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export const ROLE_LABELS: Record<Role, string> = {
    admin: 'Admin',
    cleaner: 'Cleaner',
};
