import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { after } from 'next/server';

import Container from '@/app/components/Container';
import DrawnTick from '@/app/components/DrawnTick';
import { settleCardPayments } from '@/app/libs/cardPayments.server';
import { formatPounds } from '@/app/libs/money';
import { requestIdFromPayToken } from '@/app/libs/payLink';
import { getBankDetails, amountDue, isPaid } from '@/app/libs/payments';
import prisma from '@/app/libs/prismadb';
import { cardPaymentsOn } from '@/app/libs/sumup';
import { BankRows, CheckingPayment, PayOptions } from './PayByCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Pay for your stay',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};

const ukDate = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...options }).format(date).replace(',', '');

// "Mon 15 – Fri 19 March 2027"; the month and year are repeated only when they change
function stayDates(start: Date, end: Date): string {
    const day = { weekday: 'short', day: 'numeric' } as const;
    const same = (options: Intl.DateTimeFormatOptions) => ukDate(start, options) === ukDate(end, options);
    const from = !same({ year: 'numeric' })
        ? ukDate(start, { ...day, month: 'long', year: 'numeric' })
        : ukDate(start, same({ month: 'long' }) ? day : { ...day, month: 'long' });
    return `${from} – ${ukDate(end, { ...day, month: 'long', year: 'numeric' })}`;
}

// Where a guest pays for an accepted booking, from the link in their email
const PayPage = async ({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ returned?: string; pay?: string }> }) => {
    const { token } = await params;
    const requestId = requestIdFromPayToken(token);
    if (!requestId) notFound();

    await settleCardPayments(requestId, { defer: after }).catch((error) => console.error('Card payment check error:', error));

    const booking = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        select: {
            status: true, startDate: true, endDate: true, nights: true, guestCount: true, totalPrice: true, paidBefore: true, paymentStatus: true, paymentReference: true, paymentDueAt: true,
            listing: { select: { title: true, imageSrc: true } },
        },
    });
    if (!booking) notFound();

    const paid = isPaid(booking);
    const payable = booking.status === 'ACCEPTED' && !paid && booking.endDate > new Date();
    const cards = cardPaymentsOn();
    const bank = getBankDetails();
    const query = await searchParams;
    const returned = query.returned === '1';
    const openBank = query.pay === 'bank';

    const confirmed = booking.status === 'ACCEPTED' && paid;
    const { status, startDate, endDate, nights, guestCount, paymentReference: reference, paymentDueAt, listing } = booking;

    return (
        <Container>
            <div className="mx-auto max-w-md py-8 md:py-14">
                <h1 className="flex items-center gap-2 text-xl font-extrabold text-ink">
                    {confirmed && <DrawnTick className="shrink-0 text-2xl text-emerald-700" />}
                    {payable ? 'Pay for your stay' : confirmed ? "You're booked" : 'Nothing to pay'}
                </h1>
                {confirmed && <p className="mt-1 text-slate-600">Your receipt is on its way by email.</p>}
                {status !== 'ACCEPTED' && <p className="mt-1 text-slate-600">This booking is no longer active.</p>}

                <div className="mt-5 flex items-center gap-4">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-band">
                        <Image src={listing.imageSrc} alt="" fill priority sizes="80px" className="object-cover" />
                    </div>
                    <div className="min-w-0 text-sm text-slate-600">
                        <p className="text-base font-bold text-ink">{listing.title}</p>
                        <p>{stayDates(startDate, endDate)}</p>
                        <p>{nights} night{nights === 1 ? '' : 's'}, {guestCount} guest{guestCount === 1 ? '' : 's'}</p>
                    </div>
                </div>

                {(payable || confirmed) && (
                    <dl className="mt-5 flex flex-col gap-1 border-t border-line pt-4 text-sm">
                        <div className="flex items-baseline justify-between gap-4">
                            <dt className="text-base font-bold text-ink">{paid ? 'Paid' : booking.paidBefore ? 'Left to pay' : 'Total'}</dt>
                            <dd className="text-xl font-extrabold text-ink">{formatPounds(paid ? booking.totalPrice : amountDue(booking))}</dd>
                        </div>
                        {payable && !!booking.paidBefore && (
                            <div className="flex justify-between gap-4 text-slate-600">
                                <dt>Already paid</dt>
                                <dd>{formatPounds(booking.paidBefore)} of {formatPounds(booking.totalPrice)}</dd>
                            </div>
                        )}
                        {payable && paymentDueAt && (
                            <div className="flex justify-between gap-4 text-slate-600">
                                <dt>Due</dt>
                                <dd>{ukDate(paymentDueAt, { weekday: 'short', day: 'numeric', month: 'long' })}</dd>
                            </div>
                        )}
                        {confirmed && reference && (
                            <div className="flex justify-between gap-4 text-slate-600">
                                <dt>Reference</dt>
                                <dd>{reference}</dd>
                            </div>
                        )}
                    </dl>
                )}

                {payable && returned && <CheckingPayment />}
                {payable && (
                    <div className="mt-6">
                        {cards
                            ? <PayOptions token={token} bank={bank} reference={reference} bankOpen={openBank} />
                            : bank && reference && (
                                <>
                                    <h2 className="font-bold text-ink">Pay by bank transfer</h2>
                                    <BankRows bank={bank} reference={reference} />
                                </>
                            )}
                    </div>
                )}
            </div>
        </Container>
    );
};

export default PayPage;
