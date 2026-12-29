import { roundMoney } from './money';

// Apart from payments.ts so the Bookings page can use it in the browser

type Owed = { totalPrice: number; paymentStatus?: string | null; paidBefore?: number | null };

/** What the guest has paid so far. Part of the total when their dates moved and the new ones cost more. */
export function amountPaid(booking: Owed): number {
    return booking.paymentStatus === 'PAID' ? booking.totalPrice : booking.paidBefore ?? 0;
}

/** What the guest still has to pay. */
export function amountDue(booking: Owed): number {
    return roundMoney(booking.totalPrice - amountPaid(booking));
}
