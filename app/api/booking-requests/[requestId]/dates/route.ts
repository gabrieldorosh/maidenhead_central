import { Prisma } from '@prisma/client';
import { after, NextResponse } from 'next/server';

import getCurrentUser from '@/app/actions/getCurrentUser';
import { formatUkDate, overlappingReservations } from '@/app/libs/bookingRules';
import { syncListingCalendars } from '@/app/libs/calendarFreshness';
import { closeCardCheckouts, settleCardPayments } from '@/app/libs/cardPayments.server';
import { sendCheckInEmailIfDue } from '@/app/libs/checkInEmail';
import { planDateChange, shortStayDates } from '@/app/libs/dateChange';
import { createDatesChangedEmail } from '@/app/libs/emailTemplates';
import { requireHostRequest } from '@/app/libs/hostBookingRequest';
import { createHostDatesChangedEmail } from '@/app/libs/hostEmails';
import { createMailer } from '@/app/libs/mailer';
import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import { notifyHosts } from '@/app/libs/notifyHosts';
import { payUrl } from '@/app/libs/payLink';
import { computePaymentDueAt, getBankDetails, getPaymentDeadlineDays, PAYMENT_STATUS } from '@/app/libs/payments';
import prisma from '@/app/libs/prismadb';
import { cardPaymentsOn } from '@/app/libs/sumup';

const resend = createMailer();

class ActionError extends Error {
    constructor(message: string, public status: number) {
        super(message);
    }
}

/**
 * Host moves an accepted booking to other dates, after the guest asked.
 * Body: { startDate, endDate, askedOn?: 'YYYY-MM-DD', message?: string }
 * With preview: true nothing changes; the reply says whether the dates are
 * free and what it means for the price. Otherwise the home's Airbnb calendar is
 * checked first, as when accepting (code "calendar-unchecked", skipCalendarCheck).
 */
export async function POST(
    httpRequest: Request,
    { params }: { params: Promise<{ requestId?: string }> }
) {
    const { request, response } = await requireHostRequest((await params).requestId);
    if (response) return response;

    const body = (await httpRequest.json().catch(() => null)) ?? {};
    const hostMessage = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) || null : null;
    const preview = body.preview === true;

    if (!preview) {
        if (body.skipCalendarCheck !== true && (await syncListingCalendars(request.listingId)) === 'failed') {
            return NextResponse.json(
                { error: "We couldn't check the Airbnb calendar just now, so these dates may already be taken there.", code: 'calendar-unchecked' },
                { status: 503 }
            );
        }
        // A card payment made moments ago changes what's owed
        await settleCardPayments(request.id, { defer: after }).catch((error) => console.error('Card payment check error:', error));
    }

    try {
        const { before, plan, paymentDueAt } = await prisma.$transaction(async (tx) => {
            const booking = await tx.bookingRequest.findUniqueOrThrow({ where: { id: request.id }, include: { listing: true } });
            if (booking.status !== 'ACCEPTED' || !booking.reservationId) {
                throw new ActionError('Only accepted bookings can be moved to other dates', 409);
            }
            const now = new Date();
            const result = planDateChange(booking, booking.listing, body, now);
            if (!result.ok) throw new ActionError(result.error, 400);
            const plan = result.plan;

            // So this can't cross with a request being accepted for the same nights
            if (!preview) await tx.listing.update({ where: { id: booking.listingId }, data: { bookingLockedAt: now }, select: { id: true } });
            const clash = await tx.reservation.findFirst({
                where: { AND: [overlappingReservations(booking.listingId, plan.startDate, plan.endDate), { id: { not: booking.reservationId } }] },
                select: { id: true },
            });
            if (clash) throw new ActionError('Some of these nights are already booked or blocked', 409);

            const owes = plan.due > 0;
            const paymentDueAt = owes ? computePaymentDueAt(now, plan.startDate, getPaymentDeadlineDays()) : null;
            if (preview) return { before: booking, plan, paymentDueAt };

            await tx.reservation.update({
                where: { id: booking.reservationId },
                data: { startDate: plan.startDate, endDate: plan.endDate, totalPrice: plan.totalPrice },
            });
            const wasPaid = booking.paymentStatus === PAYMENT_STATUS.PAID;
            const { count } = await tx.bookingRequest.updateMany({
                // Not if it was paid, moved or cancelled since it was read
                where: { id: booking.id, status: 'ACCEPTED', updatedAt: booking.updatedAt },
                data: {
                    startDate: plan.startDate,
                    endDate: plan.endDate,
                    nights: plan.nights,
                    totalPrice: plan.totalPrice,
                    discountAmount: plan.quote.discount,
                    offersAmount: plan.quote.offersTotal || null,
                    offerSummary: plan.quote.offers.map((offer) => offer.label).join(', ') || null,
                    cleaningFee: plan.quote.cleaningFee || null,
                    extras: plan.quote.extras,
                    dateChanges: { push: { changedAt: now, askedOn: plan.askedOn, startDate: booking.startDate, endDate: booking.endDate, totalPrice: booking.totalPrice, paidAt: booking.paidAt } },
                    ...(owes
                        ? {
                            paymentStatus: PAYMENT_STATUS.AWAITING, paidAt: null, paymentDueAt,
                            paidBefore: plan.alreadyPaid || null,
                            cardPaidCheckoutId: null, // so the difference can be paid either way
                            receiptSentAt: null, // a new receipt once it's paid
                        }
                        : {
                            paymentStatus: PAYMENT_STATUS.PAID, paidBefore: null, paymentDueAt: null,
                            // Was waiting for a difference that the new dates don't have
                            ...(wasPaid ? {} : { paidAt: now, receiptSentAt: now }),
                        }),
                    // These go by the check-in date, so they're due again
                    paymentOverdueNoticeAt: null,
                    preArrivalSentAt: null,
                    hostReminderSentAt: null,
                    noDoorCodeAlertAt: null,
                },
            });
            if (count !== 1) throw new ActionError('This booking was just updated. Refresh and try again.', 409);
            return { before: booking, plan, paymentDueAt };
        });

        const summary = {
            nights: plan.nights,
            newPrice: plan.quote.total,
            totalPrice: plan.totalPrice,
            alreadyPaid: plan.alreadyPaid,
            due: plan.due,
            refund: plan.refund,
            maxRefundPercent: plan.maxRefundPercent,
            late: plan.late,
            movedBefore: plan.movedBefore,
        };
        if (preview) return NextResponse.json(summary);

        // Any payment page still open asks for the old amount
        after(() => closeCardCheckouts(before.id));
        const currentUser = await getCurrentUser();
        const oldDates = shortStayDates(before.startDate, before.endDate);
        after(async () => {
            const changedBy = currentUser?.name || currentUser?.email || 'A host';
            await notifyHosts(
                `${changedBy} changed ${before.guestName}'s dates`,
                createHostDatesChangedEmail({
                    changedBy, oldDates, guestName: before.guestName, listingTitle: before.listing.title,
                    startDate: plan.startDate, endDate: plan.endDate, reference: before.paymentReference,
                    due: plan.due, refund: plan.refund, totalPrice: plan.totalPrice,
                }),
                null,
                currentUser?.email
            );
        });

        // Tell the guest (best effort; the change is saved either way)
        let emailSent = false;
        try {
            const { error } = await resend.emails.send({
                from: `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM_ADDRESS}>`,
                to: [before.guestEmail],
                replyTo: await getNotificationEmails(currentUser?.email),
                subject: `Your dates have changed - ${before.listing.title}`,
                html: createDatesChangedEmail({
                    guestName: before.guestName,
                    listingTitle: before.listing.title,
                    imageSrc: before.listing.imageSrc,
                    checkInDate: formatUkDate(plan.startDate),
                    checkOutDate: formatUkDate(plan.endDate),
                    nights: plan.nights,
                    guestCount: before.guestCount,
                    totalPrice: plan.totalPrice,
                    oldDates,
                    hostMessage,
                    alreadyPaid: plan.alreadyPaid,
                    due: plan.due,
                    refund: plan.refund,
                    maxRefundPercent: plan.maxRefundPercent,
                    payment: {
                        reference: before.paymentReference ?? '',
                        bank: getBankDetails(),
                        payUrl: cardPaymentsOn() ? payUrl(before.id) : null,
                        dueBy: paymentDueAt ? formatUkDate(paymentDueAt) : null,
                    },
                }),
            });
            emailSent = !error;
            if (error) console.error('Dates changed email error:', error);
        } catch (error) {
            console.error('Dates changed email error:', error);
        }

        // Moved to today, with everything ready
        if (plan.due <= 0) await sendCheckInEmailIfDue(before.id);

        return NextResponse.json({ ...summary, emailSent });
    } catch (error) {
        if (error instanceof ActionError) {
            return NextResponse.json({ error: error.message }, { status: error.status });
        }
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
            return NextResponse.json({ error: 'Another booking for this property was just updated. Refresh and try again.' }, { status: 409 });
        }
        console.error('Change dates error:', error);
        return NextResponse.json({ error: 'Could not change the dates' }, { status: 500 });
    }
}
