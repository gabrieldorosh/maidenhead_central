import { emailLogoUrl, siteUrl } from './siteUrl';
import { formatPounds } from './money';
import { CANCELLATION_POLICY_SHORT } from './cancellation';
import { escapeHtml } from './bookingRules';
import { textsOn } from './smsWorks';
import { HouseCharge, petsLabel, ruleGroups } from './houseRules';

// ---- The shared look: small and plain, so the main thing fits on one phone screen ----

// `intro` and `body` are HTML, so escape anything typed by a person
export function emailPage(title: string, intro: string, body: string): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${escapeHtml(title)}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; font-size: 15px; line-height: 1.5; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 480px; margin: 0 auto;">
            <tr>
                <td style="padding: 28px 24px 36px;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="120" style="display: block; border: 0; height: auto;">
                    <h1 style="margin: 24px 0 4px 0; font-size: 20px; font-weight: 800; line-height: 1.3; color: #0d1b3a;">${escapeHtml(title)}</h1>
                    <p style="margin: 0; color: #43506b;">${intro}</p>
                    ${body}
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

type Row = [label: string, value: string | null | undefined];

// Label on the left, value on the right; rows with no value are left out
export const rowsHtml = (rows: Row[]) => rows.filter(([, value]) => value).map(([label, value]) => `
                        <tr>
                            <td style="padding: 4px 12px 4px 0; color: #5b6475; vertical-align: top; white-space: nowrap;">${label}</td>
                            <td style="padding: 4px 0; text-align: right; color: #0d1b3a;">${escapeHtml(value!).replace(/\n/g, '<br>')}</td>
                        </tr>`).join('');

export const linkRow = (label: string, href: string, text: string) => `
                        <tr>
                            <td style="padding: 4px 12px 4px 0; color: #5b6475; vertical-align: top;">${label}</td>
                            <td style="padding: 4px 0; text-align: right;"><a href="${escapeHtml(href)}" style="color: #0047ab;">${escapeHtml(text)}</a></td>
                        </tr>`;

export const totalHtml = (label: string, amount: number) => `
                        <tr>
                            <td style="padding: 8px 0 0; font-size: 16px; font-weight: 700;">${label}</td>
                            <td style="padding: 8px 0 0; font-size: 20px; font-weight: 800; text-align: right;">${formatPounds(amount)}</td>
                        </tr>`;

export const detailsTable = (rows: string) => `
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin: 18px 0 10px; padding-top: 10px; border-top: 1px solid #e3e8f1; font-size: 14px;">${rows}
                    </table>`;

export const button = (href: string, content: string, style = 'background: #0047ab; border: 1px solid #0047ab; color: #ffffff;') =>
  `<a href="${escapeHtml(href)}" style="display: block; margin-top: 12px; padding: 13px 16px; border-radius: 12px; text-align: center; text-decoration: none; font-size: 15px; line-height: 24px; font-weight: 700; ${style}">${content}</a>`;

export const smallPrint = (html: string) => `<p style="margin: 18px 0 0 0; font-size: 13px; color: #5b6475;">${html}</p>`;

// Longer text the host wrote, such as directions, after the main details
const textSection = (title: string, text: string | null | undefined) => (text ? htmlSection(title, escapeHtml(text)) : '');

const htmlSection = (title: string, html: string) => `
                    <h2 style="margin: 22px 0 4px 0; font-size: 15px; font-weight: 700; color: #0d1b3a;">${title}</h2>
                    <div style="font-size: 14px; color: #2b3550; white-space: pre-line;">${html}</div>`;

export const inBox = (html: string) =>
  `<div style="margin-top: 16px; padding: 14px 16px; background: #f3f7fd; border-radius: 12px; color: #2b3550; white-space: pre-line;">${html}</div>`;

// The word and time stay together (\u00a0) if the line is too long
const at = (date: string, word: 'from' | 'by', time?: string | null) => `${date}${time ? ` ${word}\u00a0${time}` : ''}`;

// Email photos: the site's own files need the full address, and Cloudinary
// originals can be several megabytes, so ask for one the right size.
export function emailPhotoUrl(imageSrc: string): string {
  if (imageSrc.startsWith('/')) return `${siteUrl()}${imageSrc}`;
  return imageSrc.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, '$1c_fill,w_240,h_192,q_auto,f_jpg/');
}

interface HomeProps {
  listingTitle: string;
  imageSrc?: string | null; // the home's cover photo
  nights: number;
  guestCount: number;
}

// The home's photo and name, and how long for
const homeHtml = ({ listingTitle, imageSrc, nights, guestCount }: HomeProps) => `
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 22px;">
                        <tr>
                            ${imageSrc ? `<td width="96" style="vertical-align: middle;"><img src="${escapeHtml(emailPhotoUrl(imageSrc))}" alt="" width="80" height="64" style="display: block; border: 0; width: 80px; height: 64px; object-fit: cover; border-radius: 12px;"></td>` : ''}
                            <td style="vertical-align: middle; font-size: 14px; color: #5b6475;">
                                <div style="font-size: 16px; font-weight: 700; color: #0d1b3a;">${escapeHtml(listingTitle)}</div>
                                <div>${count(nights, 'night')}, ${count(guestCount, 'guest')}</div>
                            </td>
                        </tr>
                    </table>`;

// ---- Booking requests ----

interface BookingRequestEmailProps {
  listing: { title: string };
  guest: {
    name: string;
    email: string;
    phone: string;
  };
  booking: {
    checkInDate: string;
    checkOutDate: string;
    nights: number;
    totalPrice: number;
    extras?: { name: string; amount: number }[];
    guestCount: number;
  };
  message?: string;
}

// To the hosts when a guest asks to book: who, when and how much, with a
// button to the page where they answer. Replying goes to the guest.
export function createBookingRequestEmail({ listing, guest, booking, message }: BookingRequestEmailProps): string {
  return emailPage(
    `${guest.name} would like to stay`,
    `${escapeHtml(listing.title)}, ${count(booking.nights, 'night')}, ${count(booking.guestCount, 'guest')}`,
    `${message ? inBox(escapeHtml(message)) : ''}${detailsTable(`${rowsHtml([
      ['Check-in', booking.checkInDate],
      ['Check-out', booking.checkOutDate],
      ['Extras', (booking.extras ?? []).map((extra) => extra.name).join(', ')],
    ])}${linkRow('Phone', `tel:${guest.phone.replace(/[^+\d]/g, '')}`, guest.phone)}${linkRow('Email', `mailto:${guest.email}`, guest.email)}${totalHtml('Guest pays', booking.totalPrice)}`)}
                    ${button(`${siteUrl()}/bookings`, 'Accept or decline')}
                    ${smallPrint('Accepting closes the dates and emails the guest how to pay. To ask them something first, reply to this email.')}`
  );
}

interface GuestBooking extends HomeProps {
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  totalPrice: number;
}

const cancellationPolicy = `${CANCELLATION_POLICY_SHORT} No refund after that.`;

// To the guest straight after they ask to book. They saw the full price
// breakdown when they sent it, so this only has the total.
export function createRequestReceivedEmail(booking: GuestBooking & { extras?: { name: string; amount: number }[] | null }): string {
  return emailPage(
    "We've got your request",
    `Hi ${escapeHtml(booking.guestName)}, we'll email you soon to say if we can accept it. Your stay isn't booked until then, and there's nothing to pay yet.`,
    `${homeHtml(booking)}${detailsTable(`${rowsHtml([
      ['Check-in', booking.checkInDate],
      ['Check-out', booking.checkOutDate],
      ['Extras', (booking.extras ?? []).map((extra) => extra.name).join(', ')],
    ])}${totalHtml('Total', booking.totalPrice)}`)}
                    ${smallPrint(cancellationPolicy)}
                    ${smallPrint('Need to change something? Reply to this email.')}`
  );
}

interface BookingDecisionEmailProps extends GuestBooking {
  status: 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  hostMessage?: string | null;
  // On a cancellation: who asked for it, and what the guest paid and gets back (#57, #60)
  cancelledBy?: 'guest' | 'host' | null;
  paidAmount?: number | null;
  refundAmount?: number | null;
  // Bank transfer details, included when a request is accepted (#53)
  payment?: {
    reference: string;
    bank: { accountName: string; sortCode: string; accountNumber: string } | null;
    payUrl?: string | null; // page to pay by card, when card payments are on
    dueBy?: string | null; // with a payment deadline, unpaid bookings are cancelled after this
  } | null;
}

// Email to the guest when the host accepts, declines or cancels their request.
export function createBookingDecisionEmail(booking: BookingDecisionEmailProps): string {
  const { status, hostMessage, cancelledBy, paidAmount, refundAmount } = booking;
  if (status === 'ACCEPTED') return createAcceptedEmail(booking);

  const [title, intro] = status === 'DECLINED'
    ? ["We can't accept your request", "sorry, we can't host you on these dates. There's nothing to pay."]
    : ['Your booking is cancelled', cancelledBy === 'guest' ? 'we have cancelled your booking, as you asked.' : 'we have had to cancel this booking.'];
  return emailPage(
    title,
    `Hi ${escapeHtml(booking.guestName)}, ${intro}`,
    `${hostMessage ? inBox(escapeHtml(hostMessage)) : ''}${homeHtml(booking)}${detailsTable(rowsHtml([
      ['Check-in', booking.checkInDate],
      ['Check-out', booking.checkOutDate],
    ]))}
                    ${status === 'CANCELLED' && paidAmount ? `<p style="margin: 14px 0 0 0; color: #2b3550;"><strong>About your payment:</strong> ${refundText(paidAmount, refundAmount, cancelledBy)}</p>` : ''}
                    ${status === 'DECLINED' ? button(siteUrl(), 'Try other dates or homes') : ''}
                    ${smallPrint('Any questions? Reply to this email.')}`
  );
}

function refundText(paid: number, refund: number | null | undefined, cancelledBy: 'guest' | 'host' | null | undefined): string {
  const youPaid = `you paid ${formatPounds(paid)} for this booking.`;
  if (refund === null || refund === undefined) return `${youPaid} We will contact you about your refund.`;
  const how = 'We will pay it back the same way you paid, within 14 days.';
  if (cancelledBy !== 'guest') return `${youPaid} You will get a full refund of ${formatPounds(refund)}. ${how}`;
  if (refund <= 0) return `${youPaid} Under our cancellation policy, no refund is due this close to check-in.`;
  return `${youPaid} Under our cancellation policy your refund is ${formatPounds(refund)}. ${how}`;
}

// An accepted request: the stay, the total and how to pay. With card payments
// on there's a button for each way, and the bank details are on that page.
// How to pay: buttons with card payments on, else the bank details
function howToPay(payment: BookingDecisionEmailProps['payment']): string {
  const { bank, payUrl, reference } = payment ?? {};
  // PNG, as many email apps don't show SVG
  const icon = (file: string) =>
    `<img src="${siteUrl()}/images/${file}.png" alt="" width="20" height="20" style="display: inline-block; border: 0; margin-right: 8px; vertical-align: -4px;">`;

  const byBank = payment && !payUrl ? `
                    <h2 style="margin: 22px 0 4px 0; font-size: 15px; font-weight: 700;">How to pay</h2>
                    ${bank ? `<p style="margin: 0; font-size: 14px; color: #2b3550;">Pay by bank transfer and use the reference, so we can match your payment.</p>${detailsTable(rowsHtml([
                      ['Reference', reference], ['Account name', bank.accountName], ['Sort code', bank.sortCode], ['Account number', bank.accountNumber],
                    ]))}` : `<p style="margin: 0; font-size: 14px; color: #2b3550;">We'll send you our bank details shortly. Please use the reference <strong>${escapeHtml(payment.reference)}</strong> when you pay.</p>`}` : '';
  return `${byBank}
                    ${payUrl ? button(payUrl, `${icon('email-card')}Pay by card`) : ''}
                    ${payUrl && bank ? button(`${payUrl}?pay=bank`, `${icon('email-bank')}Pay by bank transfer`, 'background: #ffffff; border: 1px solid #d3dbe8; color: #0d1b3a;') : ''}`;
}

function createAcceptedEmail({ guestName, hostMessage, payment, totalPrice, ...booking }: BookingDecisionEmailProps): string {
  const { dueBy, payUrl, reference } = payment ?? {};
  return emailPage(
    'Your request is accepted',
    `Hi ${escapeHtml(guestName)}, please pay${dueBy ? ` by ${escapeHtml(dueBy)}` : ''} to confirm your stay.`,
    `${hostMessage ? inBox(escapeHtml(hostMessage)) : ''}${homeHtml(booking)}${detailsTable(`${rowsHtml([
      ['Check-in', booking.checkInDate],
      ['Check-out', booking.checkOutDate],
      ['Reference', payUrl ? reference : null],
    ])}${totalHtml('Total', totalPrice)}`)}${howToPay(payment)}
                    ${smallPrint(`${dueBy && !payUrl ? "If payment hasn't arrived by then, we may cancel the booking and release the dates. " : ''}${cancellationPolicy}`)}`
  );
}

interface DatesChangedEmailProps extends GuestBooking {
  oldDates: string; // e.g. "Fri 5 – Mon 8 Mar 2027"
  hostMessage?: string | null;
  alreadyPaid: number; // before the change
  due: number; // left to pay now
  refund: number; // to give back now, because the new dates cost less
  maxRefundPercent: 0 | 50 | 100; // the most they can get back if they cancel later
  payment: NonNullable<BookingDecisionEmailProps['payment']>;
}

// To the guest when the host moves their booking to other dates.
export function createDatesChangedEmail({ guestName, hostMessage, oldDates, alreadyPaid, due, refund, maxRefundPercent, payment, totalPrice, ...booking }: DatesChangedEmailProps): string {
  const { dueBy, reference } = payment;
  const by = dueBy ? ` by ${escapeHtml(dueBy)}` : '';
  const next = due > 0
    ? alreadyPaid > 0 ? `The new dates cost more, so please pay the ${formatPounds(due)} difference${by}.` : `Please pay${by} to confirm your stay.`
    : refund > 0 ? `The new dates cost less, so we'll refund ${formatPounds(refund)} the same way you paid, within 14 days.`
    : "There's nothing more to pay.";
  const ifYouCancel = maxRefundPercent === 100 ? 'If you cancel later: full refund up to 6 weeks before your new check-in date, 50% up to 1 month before, and no refund after that.'
    : maxRefundPercent === 50 ? `If you cancel later: 50% refund up to 1 month before your new check-in date, and no refund after that.`
    : 'This booking can no longer be refunded if you cancel.';
  return emailPage(
    'Your dates have changed',
    `Hi ${escapeHtml(guestName)}, we've moved your stay to the dates below. ${next}`,
    `${hostMessage ? inBox(escapeHtml(hostMessage)) : ''}${homeHtml(booking)}${detailsTable(`${rowsHtml([
      ['Check-in', booking.checkInDate],
      ['Check-out', booking.checkOutDate],
      ['Old dates', oldDates],
      ['Reference', reference],
      ['Total', due > 0 && alreadyPaid > 0 ? formatPounds(totalPrice) : null],
      ['Already paid', due > 0 && alreadyPaid > 0 ? formatPounds(alreadyPaid) : null],
    ])}${due > 0 && alreadyPaid > 0 ? totalHtml('Left to pay', due) : totalHtml('Total', totalPrice)}`)}${due > 0 ? howToPay(payment) : ''}
                    ${smallPrint(ifYouCancel)}
                    ${smallPrint('Is something wrong? Reply to this email.')}`
  );
}

// ---- Around a stay ----

// From the home's check-in details
interface StayInfo {
  address?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  arrivalInstructions?: string | null;
  houseRules?: string | null;
  charges?: HouseCharge[] | null;
  petsAllowed?: boolean | null;
}

interface StayEmailBase {
  phone?: string | null; // for the guest to ring, if there is one
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  reference?: string | null;
}

const whereAndWhen = ({ checkInDate, checkOutDate }: Pick<StayEmailBase, 'checkInDate' | 'checkOutDate'>, info?: StayInfo | null): Row[] => [
  ['Address', info?.address],
  ['Check-in', at(checkInDate, 'from', info?.checkInTime)],
  ['Check-out', at(checkOutDate, 'by', info?.checkOutTime)],
];

// The same rules, headings and charges as on the home's page
function rulesSection(info?: StayInfo | null): string {
  const pets = petsLabel(info?.petsAllowed);
  const groups = ruleGroups(info?.houseRules).map(({ heading, rules }) =>
    `${heading ? `<strong>${escapeHtml(heading)}</strong>\n` : ''}${rules.map(escapeHtml).join('\n')}`);
  const charges = info?.charges?.length
    ? `<strong>Charges</strong>\n${info.charges.map(({ item, cost }) => `${escapeHtml(item)}: ${escapeHtml(cost)}`).join('\n')}`
    : null;
  const parts = [pets, ...groups, charges].filter(Boolean);
  return parts.length ? htmlSection('House rules', parts.join('\n\n')) : '';
}

const arrivalSections = (info?: StayInfo | null) =>
  `${textSection('Getting there and arriving', info?.arrivalInstructions)}${rulesSection(info)}`;

// The text is only for UK mobiles, so the email is the one to rely on
const doorCodeComes = () =>
  `We'll email your door code and the Wi-Fi details 30 minutes before check-in${textsOn() ? ", and text the code if you gave us a UK mobile number" : ''}.`;

// The guest's way to reach us: the hosts' number if they've added one
const helpLine = (question: string, phone?: string | null) => (phone
  ? `${question} Call <a href="tel:${escapeHtml(phone.replace(/[^+\d]/g, ''))}" style="color: #0047ab; white-space: nowrap;">${escapeHtml(phone)}</a> or reply to this email.`
  : `${question} Reply to this email.`);

const codeBox = (doorCode: string) => `
                    <div style="margin-top: 16px; padding: 14px 16px; background: #f3f7fd; border-radius: 12px; text-align: center;">
                        <div style="font-size: 13px; color: #5b6475;">Lockbox code</div>
                        <div style="font-size: 30px; line-height: 1.3; font-weight: 700; letter-spacing: 6px; font-family: 'Courier New', monospace;">${escapeHtml(doorCode)}</div>
                    </div>`;

// Sent to the guest on check-in day, only once the booking is paid (#59).
export function createCheckInEmail({ guestName, listingTitle, doorCode, reference, info, phone, ...dates }: StayEmailBase & {
  doorCode: string;
  info: (StayInfo & { wifiName?: string | null; wifiPassword?: string | null }) | null;
}): string {
  return emailPage(
    'Your check-in details',
    `Hi ${escapeHtml(guestName)}, here is everything you need for ${escapeHtml(listingTitle)}.`,
    `${codeBox(doorCode)}${detailsTable(rowsHtml([
      ...whereAndWhen(dates, info),
      ['Wi-Fi network', info?.wifiName],
      ['Wi-Fi password', info?.wifiPassword],
      ['Reference', reference],
    ]))}${arrivalSections(info)}
                    ${smallPrint('Please keep the code private.')}${smallPrint(helpLine("Can't get in, or need anything during your stay?", phone))}`
  );
}

interface HostLockboxReminderProps {
  listingTitle: string;
  guestName: string;
  checkInDate: string;
  doorCode: string | null;
  codeFromPrevious?: boolean; // no new code set, so the guest gets the last one
  paid: boolean;
  requestsUrl: string;
}

// Reminds the host, the day before check-in, to set the lockbox (#58).
export function createHostLockboxReminderEmail({
  listingTitle,
  guestName,
  checkInDate,
  doorCode,
  codeFromPrevious,
  paid,
  requestsUrl,
}: HostLockboxReminderProps): string {
  const about = !doorCode
    ? "<strong>No door code is set yet.</strong> Set one, or the guest won't get their check-in email."
    : codeFromPrevious
      ? 'No new code is set, so the guest will be sent this one, the last used on this website. If the lockbox has been changed since, for example for an Airbnb guest, enter the current code on the Bookings page.'
      : '';
  const paragraph = (html: string) => `<p style="margin: 14px 0 0 0; color: #2b3550;">${html}</p>`;
  return emailPage(
    `Set the lockbox for ${guestName}`,
    `${escapeHtml(guestName)} checks in to ${escapeHtml(listingTitle)} on ${escapeHtml(checkInDate)}.`,
    `${doorCode ? codeBox(doorCode) : ''}${about ? paragraph(about) : ''}
                    ${paid ? '' : paragraph("<strong>Payment hasn't been marked as received.</strong> The guest only gets the code once you mark the booking as paid.")}
                    ${button(requestsUrl, doorCode ? 'Open bookings' : 'Set the door code')}`
  );
}

interface VerifyEmailProps {
  name?: string | null;
  verifyUrl: string;
  expiresInHours: number;
}

const hi = (name?: string | null) => `Hi${name ? ` ${escapeHtml(name)}` : ''}`;

const plainLink = (href: string) =>
  smallPrint(`Button not working? Copy this link into your browser:<br><a href="${escapeHtml(href)}" style="color: #5b6475; word-break: break-all;">${escapeHtml(href)}</a>`);

// Sent when someone signs up with an email and password, and again if they
// try to sign in before confirming their address.
export function createVerifyEmailEmail({ name, verifyUrl, expiresInHours }: VerifyEmailProps): string {
  return emailPage(
    'Confirm your email',
    `${hi(name)}, please confirm this is your email address to finish setting up your account.`,
    `${button(verifyUrl, 'Confirm email')}
                    ${smallPrint(`This link works for ${expiresInHours} hours. If you didn't create an account, you can ignore this email.`)}
                    ${plainLink(verifyUrl)}`
  );
}

interface PasswordResetEmailProps {
  name?: string | null;
  resetUrl: string;
  expiresInMinutes: number;
  /** false for accounts made with Google, which have no password yet */
  hasPassword?: boolean;
}

export function createPasswordResetEmail({ name, resetUrl, expiresInMinutes, hasPassword = true }: PasswordResetEmailProps): string {
  const intro = hasPassword
    ? 'someone asked to reset the password for your Maidenhead Central account. Choose a new one below.'
    : "someone asked to reset the password for your Maidenhead Central account. You signed up with Google, so there's no password yet. You can keep using the Google button to log in, or choose a password below to log in with your email too.";
  return emailPage(
    hasPassword ? 'Reset your password' : 'Set a password',
    `${hi(name)}, ${intro}`,
    `${button(resetUrl, hasPassword ? 'Choose a new password' : 'Choose a password')}
                    ${smallPrint(`This link works once, for ${expiresInMinutes} minutes. If you didn't ask for this, you can ignore this email. ${hasPassword ? "Your password won't change." : 'Nothing about your account will change.'}`)}
                    ${plainLink(resetUrl)}`
  );
}

interface PaymentReceiptEmailProps extends StayEmailBase, HomeProps {
  amount: number;
  paidOn: string;
  // Where and when: sent with the receipt so guests can plan; the door code and Wi-Fi come 30 minutes before check-in
  stay?: StayInfo | null;
}

// Sent to the guest when the host marks their bank transfer as received (#60).
export function createPaymentReceiptEmail({ guestName, amount, reference, paidOn, stay, ...booking }: PaymentReceiptEmailProps): string {
  return emailPage(
    "You're booked",
    `Hi ${escapeHtml(guestName)}, we've received your payment. Keep this email as your receipt. ${doorCodeComes()}`,
    `${homeHtml(booking)}${detailsTable(`${rowsHtml([
      ...whereAndWhen(booking, stay),
      ['Reference', reference],
      ['Paid on', paidOn],
    ])}${totalHtml('Paid', amount)}`)}${arrivalSections(stay)}
                    ${smallPrint('Need to change something? Reply to this email.')}`
  );
}

export function createPreArrivalEmail({ guestName, listingTitle, reference, info, phone, ...dates }: StayEmailBase & { info: StayInfo | null }): string {
  return emailPage(
    'Your stay is almost here',
    `Hi ${escapeHtml(guestName)}, here is what you need to plan your arrival at ${escapeHtml(listingTitle)}. ${doorCodeComes()}`,
    `${detailsTable(rowsHtml([...whereAndWhen(dates, info), ['Reference', reference]]))}${arrivalSections(info)}
                    ${smallPrint(helpLine('Any questions before you arrive?', phone))}`
  );
}

const bookDirect = (url: string, discountPercent: number) =>
  smallPrint(`Coming back? Book on <a href="${escapeHtml(url)}" style="color: #0047ab;">our website</a> for ${discountPercent}% off every stay. Friends and family are welcome too.`);

const DEFAULT_CHECK_OUT = '10:00';

export function createCheckoutReminderEmail({
  guestName, listingTitle, checkOutDate, checkOutTime, checkoutNotes, siteUrl, discountPercent,
}: Omit<StayEmailBase, 'checkInDate' | 'reference'> & {
  checkOutTime?: string | null; checkoutNotes?: string | null; siteUrl: string; discountPercent: number;
}): string {
  return emailPage(
    `Check-out is tomorrow by ${checkOutTime || DEFAULT_CHECK_OUT}`,
    `Hi ${escapeHtml(guestName)}, we hope you're enjoying ${escapeHtml(listingTitle)}. Check-out is ${escapeHtml(checkOutDate)}. If you're leaving earlier, it helps us to know.`,
    `${textSection('Before you leave', checkoutNotes)}
                    ${smallPrint('Need anything before you go? Reply to this email.')}
                    ${bookDirect(siteUrl, discountPercent)}`
  );
}

// Asks everyone for a review, whatever they thought, and offers nothing in return
export function createThankYouEmail({
  guestName, listingTitle, thankYouNote, reviewUrl, siteUrl, discountPercent,
}: Pick<StayEmailBase, 'guestName' | 'listingTitle'> & { thankYouNote?: string | null; reviewUrl: string; siteUrl: string; discountPercent: number }): string {
  return emailPage(
    'Thank you for staying with us',
    `Hi ${escapeHtml(guestName)}, thank you for choosing ${escapeHtml(listingTitle)}. We're a small family business and we hope you had a wonderful stay.`,
    `${thankYouNote ? inBox(escapeHtml(thankYouNote)) : ''}
                    <p style="margin: 16px 0 0 0; color: #43506b;">Your review helps other guests choose. Good or bad, we'd like to hear it.</p>
                    ${button(reviewUrl, 'Write a review')}
                    ${smallPrint("If anything wasn't right, reply to this email and tell us, so we can fix it.")}
                    ${bookDirect(siteUrl, discountPercent)}`
  );
}
