import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { after } from 'next/server';

import Container from '@/app/components/Container';
import { formatUkDate } from '@/app/libs/bookingRules';
import { settleCardPayments } from '@/app/libs/cardPayments.server';
import { formatPounds } from '@/app/libs/money';
import { requestIdFromPayToken } from '@/app/libs/payLink';
import { getBankDetails, isPaid } from '@/app/libs/payments';
import prisma from '@/app/libs/prismadb';
import { cardPaymentsOn } from '@/app/libs/sumup';
import { CheckingPayment, PayByCardButton } from './PayByCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Pay for your stay',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};

const Rows: React.FC<{ rows: [string, string][] }> = ({ rows }) => (
    <dl className="divide-y divide-line">
        {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
                <dt className="shrink-0 text-slate-600">{label}</dt>
                <dd className="min-w-0 break-words text-right font-semibold text-ink">{value}</dd>
            </div>
        ))}
    </dl>
);

// Where a guest pays for an accepted booking, from the link in their email
const PayPage = async ({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ returned?: string }> }) => {
    const { token } = await params;
    const requestId = requestIdFromPayToken(token);
    if (!requestId) notFound();

    await settleCardPayments(requestId, { defer: after }).catch((error) => console.error('Card payment check error:', error));

    const booking = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        select: {
            status: true, startDate: true, endDate: true, totalPrice: true, paymentStatus: true, paymentReference: true, paymentDueAt: true,
            listing: { select: { title: true } },
        },
    });
    if (!booking) notFound();

    const paid = isPaid(booking);
    const payable = booking.status === 'ACCEPTED' && !paid && booking.endDate > new Date();
    const cards = cardPaymentsOn();
    const bank = getBankDetails();
    const returned = (await searchParams).returned === '1';

    const heading = payable ? 'Pay for your stay' : booking.status === 'ACCEPTED' && paid ? 'Paid. Your booking is confirmed' : 'Nothing to pay';
    const intro = payable
        ? 'Your booking is confirmed once you have paid.'
        : booking.status === 'ACCEPTED' && paid
            ? "Thank you. We'll email your receipt with the address and check-in times."
            : 'This booking is no longer active. Reply to our last email if you have any questions.';

    return (
        <Container>
            <div className="mx-auto max-w-lg py-10">
                <h1 className="section-title text-3xl leading-tight text-ink">{heading}</h1>
                <p className="mt-2 text-lg text-slate-600">{intro}</p>
                {payable && returned && <CheckingPayment />}
                <div className="mt-6">
                    <Rows
                        rows={[
                            ['Home', booking.listing.title],
                            ['Check-in', formatUkDate(booking.startDate)],
                            ['Check-out', formatUkDate(booking.endDate)],
                            [paid ? 'Paid' : 'Total', formatPounds(booking.totalPrice)],
                            ...(booking.paymentReference ? [['Reference', booking.paymentReference] as [string, string]] : []),
                            ...(payable && booking.paymentDueAt ? [['Pay by', formatUkDate(booking.paymentDueAt)] as [string, string]] : []),
                        ]}
                    />
                </div>

                {payable && cards && (
                    <div className="mt-6">
                        <PayByCardButton token={token} label={`Pay ${formatPounds(booking.totalPrice)} by card`} />
                        <p className="mt-3 text-center text-sm text-slate-600">Card, Apple Pay or Google Pay, on SumUp&apos;s secure page.</p>
                    </div>
                )}

                {payable && bank && booking.paymentReference && (
                    <section className="mt-10">
                        <h2 className="text-xl font-extrabold text-ink">{cards ? 'Or pay by bank transfer' : 'Pay by bank transfer'}</h2>
                        <p className="mb-2 mt-1 text-slate-600">Use your reference so we can match your payment.</p>
                        <Rows
                            rows={[
                                ['Account name', bank.accountName],
                                ['Sort code', bank.sortCode],
                                ['Account number', bank.accountNumber],
                                ['Reference', booking.paymentReference],
                            ]}
                        />
                    </section>
                )}
            </div>
        </Container>
    );
};

export default PayPage;
