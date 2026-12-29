import { escapeHtml, formatUkDate } from './bookingRules';
import { button, detailsTable, emailPage, inBox, linkRow, rowsHtml, smallPrint, totalHtml } from './emailTemplates';
import { siteUrl } from './siteUrl';

// Emails to the hosts about bookings, reviews and the site, in the same
// layout as the guest emails. The new request email is in emailTemplates.ts.

const openBookings = (text = 'Open bookings') => button(`${siteUrl()}/bookings`, text);

interface StayProps {
  guestName: string;
  listingTitle: string;
  startDate: Date;
  endDate: Date;
  reference?: string | null;
}

const stayRows = ({ startDate, endDate, reference }: StayProps) => rowsHtml([
  ['Check-in', formatUkDate(startDate)],
  ['Check-out', formatUkDate(endDate)],
  ['Reference', reference],
]);

const contactRows = (email: string, phone?: string | null) =>
  `${phone ? linkRow('Phone', `tel:${phone.replace(/[^+\d]/g, '')}`, phone) : ''}${linkRow('Email', `mailto:${email}`, email)}`;

const DECIDED = { ACCEPTED: 'accepted', DECLINED: 'declined', CANCELLED: 'cancelled' };

/** The subject and title when one host decides on a booking, for the others. */
export const decisionTitle = (decidedBy: string, status: keyof typeof DECIDED, guestName: string) =>
  `${decidedBy} ${DECIDED[status]} ${guestName}'s ${status === 'CANCELLED' ? 'booking' : 'request'}`;

export function createHostDecisionEmail(stay: StayProps & {
  decidedBy: string;
  status: keyof typeof DECIDED;
  totalPrice: number;
  cancelledBy?: string | null;
  /** Null when nothing had been paid */
  refundAmount?: number | null;
}): string {
  const why = stay.status === 'CANCELLED' && stay.cancelledBy === 'guest' ? ' The guest asked to cancel.' : '';
  const refund = stay.status === 'CANCELLED' && stay.refundAmount != null;
  return emailPage(
    decisionTitle(stay.decidedBy, stay.status, stay.guestName),
    `For ${escapeHtml(stay.listingTitle)}.${why}`,
    `${detailsTable(`${stayRows(stay)}${refund ? totalHtml('Refund owed', stay.refundAmount!) : totalHtml('Total', stay.totalPrice)}`)}
                    ${openBookings()}`
  );
}

/** For the other hosts, when one of them moves a booking. */
export function createHostDatesChangedEmail(stay: StayProps & { changedBy: string; oldDates: string; due: number; refund: number; totalPrice: number }): string {
  return emailPage(
    `${stay.changedBy} changed ${stay.guestName}'s dates`,
    `For ${escapeHtml(stay.listingTitle)}. The old dates are open again.`,
    `${detailsTable(`${stayRows(stay)}${rowsHtml([['Old dates', stay.oldDates]])}${
      stay.refund > 0 ? totalHtml('Refund owed', stay.refund) : stay.due > 0 ? totalHtml('Left to pay', stay.due) : totalHtml('Total', stay.totalPrice)}`)}
                    ${openBookings()}`
  );
}

export function createPaidByCardEmail(stay: StayProps & { amount: number }): string {
  return emailPage(
    `${stay.guestName} has paid`,
    `By card, for ${escapeHtml(stay.listingTitle)}. The booking is marked as paid.`,
    `${detailsTable(`${stayRows(stay)}${totalHtml('Paid', stay.amount)}`)}
                    ${openBookings()}`
  );
}

/** Money we may have to give back. `why` is our own wording, finishing "Sam paid by card for Edith Road, ..." */
export function createCheckCardPaymentEmail(stay: StayProps & { amount: number; why: string; transactionCode?: string | null }): string {
  return emailPage(
    'Check a card payment',
    `${escapeHtml(stay.guestName)} paid by card for ${escapeHtml(stay.listingTitle)}, ${stay.why}. Look at it in SumUp and refund it if it isn't owed.`,
    `${detailsTable(`${stayRows(stay)}${rowsHtml([['SumUp transaction', stay.transactionCode]])}${totalHtml('Paid', stay.amount)}`)}
                    ${openBookings()}`
  );
}

export function createPaymentOverdueEmail(stay: StayProps & { amount: number; dueAt: Date; guestEmail: string; guestPhone: string }): string {
  return emailPage(
    'Payment overdue',
    `${escapeHtml(stay.guestName)}'s payment for ${escapeHtml(stay.listingTitle)} was due by ${escapeHtml(formatUkDate(stay.dueAt))} and isn't marked as received.`,
    `${detailsTable(`${stayRows(stay)}${contactRows(stay.guestEmail, stay.guestPhone)}${totalHtml('Amount due', stay.amount)}`)}
                    ${openBookings()}
                    ${smallPrint("Check your bank first. If it's there, mark the booking as paid. If not, contact the guest or cancel the booking. It stays booked until you do.")}`
  );
}

export function createDoubleBookingEmail(listingTitle: string, clashes: { startDate: Date; endDate: Date }[]): string {
  return emailPage(
    `${listingTitle} is double booked`,
    'It was booked on another site for dates already booked on this website. Both bookings still stand, so decide which guest to keep and contact the other one as soon as you can.',
    `${detailsTable(rowsHtml(clashes.map((c) => ['Dates', `${formatUkDate(c.startDate)} to\n${formatUkDate(c.endDate)}`])))}
                    ${openBookings()}`
  );
}

export function createDoorCodeMayStillSendEmail(guestName: string): string {
  return emailPage(
    'A door code email may still go out',
    `The booking for ${escapeHtml(guestName)} changed, but we couldn't stop the door code email queued for today. If they shouldn't get in with that code, change the lockbox code.`,
    openBookings()
  );
}

export function createNoDoorCodeEmail(guestName: string, listingTitle: string): string {
  return emailPage(
    `No door code for ${guestName}`,
    `${escapeHtml(guestName)} checks in to ${escapeHtml(listingTitle)} today and has paid, but there is no door code to send them. Set one and we'll email it to them.`,
    openBookings('Set the door code')
  );
}

export function createTextProblemEmail({ guestName, guestPhone, listingTitle, emailed }: { guestName: string; guestPhone: string; listingTitle: string; emailed: boolean }): string {
  return emailPage(
    'A door code text may not have arrived',
    `We couldn't confirm that ${escapeHtml(guestName)} got the text with the door code for ${escapeHtml(listingTitle)}. ${emailed ? 'It was emailed to them as well, but ring them to check they have it.' : "It hasn't been emailed to them either, so ring them with it."}`,
    `${detailsTable(linkRow('Phone', `tel:${guestPhone.replace(/[^+\d]/g, '')}`, guestPhone))}
                    ${openBookings('Open bookings for the code')}`
  );
}

export function createLoginCodeEmail(code: string, minutes: number): string {
  return emailPage(
    'Your login code',
    `Type this code to finish logging in. It works for ${minutes} minutes.`,
    `<div style="margin-top: 16px; padding: 16px; background: #f3f7fd; border-radius: 12px; text-align: center; font-size: 30px; line-height: 36px; font-weight: 800; letter-spacing: 6px; color: #0d1b3a;">${escapeHtml(code)}</div>
                    ${smallPrint(`If you're not logging in, someone else knows your password. <a href="${siteUrl()}/forgot-password" style="color: #0047ab;">Reset it now</a>, and never share this code.`)}`
  );
}

export function createNewLoginEmail(name: string | null): string {
  return emailPage(
    'New login to your account',
    `Hi ${escapeHtml(name || 'there')}, your account was just used to log in on a browser we haven't seen before. If that was you, there's nothing to do.`,
    `${button(`${siteUrl()}/forgot-password`, "It wasn't me, reset my password")}
                    ${smallPrint('Resetting your password logs out every other device.')}`
  );
}

export function createNewHostEmail(added: { name: string | null; email: string | null }, addedBy: string): string {
  return emailPage(
    `${added.name || added.email} is now a host`,
    `${escapeHtml(addedBy)} gave them host access. They can see every booking, guest and door code. If that's wrong, remove them on the Team page.`,
    `${detailsTable(rowsHtml([['Name', added.name], ['Email', added.email]]))}
                    ${button(`${siteUrl()}/team`, 'Open team')}`
  );
}

export function createNewReviewEmail({ name, rating, text, listingTitle, reviewUrl }: { name: string; rating: number; text: string; listingTitle: string; reviewUrl: string }): string {
  return emailPage(
    `${name} left a ${rating}-star review`,
    `For ${escapeHtml(listingTitle)}. It's on the home's page now.`,
    `${inBox(escapeHtml(text))}
                    ${button(reviewUrl, 'See the review')}`
  );
}

/** From the contact page. Replying goes to the person who wrote it. */
export function createEnquiryEmail({ name, email, phone, message, listingTitle }: { name: string; email: string; phone?: string | null; message: string; listingTitle?: string | null }): string {
  return emailPage(
    `Message from ${name}`,
    listingTitle ? `About ${escapeHtml(listingTitle)}. Reply to this email to answer.` : 'Sent from the contact page. Reply to this email to answer.',
    `${inBox(escapeHtml(message))}${detailsTable(contactRows(email, phone))}`
  );
}
