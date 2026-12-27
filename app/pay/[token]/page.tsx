import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { after } from 'next/server';

import { LuChevronDown } from 'react-icons/lu';

import Container from '@/app/components/Container';
import { formatUkDate } from '@/app/libs/bookingRules';
import { settleCardPayments } from '@/app/libs/cardPayments.server';
import { formatPounds } from '@/app/libs/money';
import { requestIdFromPayToken } from '@/app/libs/payLink';
import { getBankDetails, isPaid } from '@/app/libs/payments';
import prisma from '@/app/libs/prismadb';
import { cardPaymentsOn } from '@/app/libs/sumup';
import { CheckingPayment, CopyRow, PayByCardButton } from './PayByCard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
    title: 'Pay for your stay',
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
};

// "Mon 15 – Fri 19 March 2027"; the month and year are repeated only when they change
function stayDates(start: Date, end: Date): string {
    const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...options }).format(date).replace(',', '');
    const day = { weekday: 'short', day: 'numeric' } as const;
    const same = (options: Intl.DateTimeFormatOptions) => format(start, options) === format(end, options);
    const from = !same({ year: 'numeric' })
        ? format(start, { ...day, month: 'long', year: 'numeric' })
        : format(start, same({ month: 'long' }) ? day : { ...day, month: 'long' });
    return `${from} – ${format(end, { ...day, month: 'long', year: 'numeric' })}`;
}

// Where a guest pays for an accepted booking, from the link in their email
const PayPage = async ({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ returned?: string }> }) => {
    const { token } = await params;
    const requestId = requestIdFromPayToken(token);
    if (!requestId) notFound();

    await settleCardPayments(requestId, { defer: after }).catch((error) => console.error('Card payment check error:', error));

    const booking = await prisma.bookingRequest.findUnique({
        where: { id: requestId },
        select: {
            status: true, startDate: true, endDate: true, nights: true, guestCount: true, totalPrice: true, paymentStatus: true, paymentReference: true, paymentDueAt: true,
            listing: { select: { title: true, imageSrc: true } },
        },
    });
    if (!booking) notFound();

    const paid = isPaid(booking);
    const payable = booking.status === 'ACCEPTED' && !paid && booking.endDate > new Date();
    const cards = cardPaymentsOn();
    const bank = getBankDetails();
    const returned = (await searchParams).returned === '1';

    const confirmed = booking.status === 'ACCEPTED' && paid;
    const total = formatPounds(booking.totalPrice);

    const bankDetails = bank && booking.paymentReference && (
        <>
            <p className="text-slate-600">Send {total} with your reference, so we know it&apos;s you.</p>
            <dl className="mt-2 divide-y divide-line">
                <CopyRow label="Reference" value={booking.paymentReference} />
                <CopyRow label="Account name" value={bank.accountName} />
                <CopyRow label="Sort code" value={bank.sortCode} />
                <CopyRow label="Account number" value={bank.accountNumber} />
            </dl>
        </>
    );

    return (
        <Container>
            <div className="mx-auto grid max-w-4xl gap-7 py-7 md:grid-cols-2 md:gap-12 md:py-14">
                {/* The stay: a small photo beside it on phones, a large one above it on wider screens */}
                <section aria-label="Your stay" className="flex items-center gap-4 md:block">
                    <div className="relative h-24 w-28 shrink-0 overflow-hidden rounded-2xl bg-band md:aspect-[4/3] md:h-auto md:w-full">
                        <Image src={booking.listing.imageSrc} alt="" fill priority sizes="(max-width: 768px) 112px, 430px" className="object-cover" />
                    </div>
                    <div className="min-w-0 md:mt-5">
                        <p className="text-lg font-extrabold leading-snug text-ink md:text-xl">{booking.listing.title}</p>
                        <p className="text-slate-700">{stayDates(booking.startDate, booking.endDate)}</p>
                        <p className="text-slate-600">
                            {booking.nights} night{booking.nights === 1 ? '' : 's'}, {booking.guestCount} guest{booking.guestCount === 1 ? '' : 's'}
                        </p>
                    </div>
                </section>

                <section>
                    {payable && (
                        <>
                            <h1 className="section-title text-3xl leading-tight text-ink">Pay to confirm your stay</h1>
                            {returned && <CheckingPayment />}
                            <p className="mt-5 text-5xl font-extrabold tracking-tight text-ink">{total}</p>
                            {booking.paymentDueAt && <p className="mt-1 text-slate-600">Due by {formatUkDate(booking.paymentDueAt)}</p>}
                            {cards && (
                                <div className="mt-6">
                                    <PayByCardButton token={token} label="Pay by card" />
                                    <p className="mt-2.5 text-center text-sm text-slate-600">Apple Pay and Google Pay work too. Payments are handled by SumUp.</p>
                                </div>
                            )}
                            {bankDetails && (cards ? (
                                <details className="group mt-6 border-t border-line">
                                    <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between font-semibold text-ink [&::-webkit-details-marker]:hidden">
                                        Pay by bank transfer instead
                                        <LuChevronDown aria-hidden="true" className="h-5 w-5 text-slate-500 transition group-open:rotate-180" />
                                    </summary>
                                    {bankDetails}
                                </details>
                            ) : (
                                <div className="mt-6 border-t border-line pt-5">
                                    <h2 className="mb-1 text-lg font-extrabold text-ink">Pay by bank transfer</h2>
                                    {bankDetails}
                                </div>
                            ))}
                        </>
                    )}
                    {!payable && confirmed && (
                        <>
                            <h1 className="section-title text-3xl leading-tight text-ink">You&apos;re booked</h1>
                            <p className="mt-3 text-lg leading-relaxed text-slate-700">
                                Thank you, we&apos;ve received your {total}. Your receipt is on its way by email, with the address and check-in times.
                            </p>
                            {booking.paymentReference && <p className="mt-3 text-slate-600">Booking reference {booking.paymentReference}</p>}
                        </>
                    )}
                    {!payable && !confirmed && (
                        <>
                            <h1 className="section-title text-3xl leading-tight text-ink">Nothing to pay</h1>
                            <p className="mt-3 text-lg leading-relaxed text-slate-700">
                                This booking is no longer active. Reply to our last email if you have any questions.
                            </p>
                        </>
                    )}
                </section>
            </div>
        </Container>
    );
};

export default PayPage;
