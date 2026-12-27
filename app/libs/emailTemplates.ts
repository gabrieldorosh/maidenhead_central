import { emailLogoUrl, siteUrl } from './siteUrl';
import { formatPounds, roundMoney } from './money';
import { CANCELLATION_POLICY_SHORT } from './cancellation';
import { escapeHtml } from './bookingRules';

interface BookingRequestEmailProps {
  listing: {
    title: string;
    locationValue: string;
    guestCount: number;
    roomCount: number;
    bathroomCount: number;
  };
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
    discountAmount?: number | null;
    offersAmount?: number | null;
    extras?: { name: string; amount: number }[];
    guestCount: number;
    meetsMinStay: boolean;
  };
  message?: string;
}

export function createBookingRequestEmail({
  listing,
  guest,
  booking,
  message
}: BookingRequestEmailProps): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>New Booking Request</title>
        <!--[if mso]>
        <noscript>
            <xml>
                <o:OfficeDocumentSettings>
                    <o:PixelsPerInch>96</o:PixelsPerInch>
                </o:OfficeDocumentSettings>
            </xml>
        </noscript>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
        
        <!-- Email Wrapper -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
            <tr>
                <td>
                    
                    <!-- Email Container -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
                        
                        <!-- Header -->
                        <tr>
                            <td style="padding: 40px 40px 32px; border-bottom: 1px solid #e3e8f1;">
                                
                                <!-- Brand Section -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding-bottom: 32px; text-align: center;">
                                            <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Header Content -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td>
                                            <h1 style="margin: 0 0 8px 0; font-size: 30px; font-weight: 800; color: #0d1b3a; line-height: 1.2;">New booking request</h1>
                                            <p style="margin: 0; font-size: 18px; color: #5b6475; font-weight: 400; line-height: 1.5;">You have a new inquiry for <strong style="font-weight: 600; color: #0d1b3a;">${escapeHtml(listing.title)}</strong></p>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        <!-- Trip Details Section -->
                        <tr>
                            <td style="padding: 40px; border-bottom: 1px solid #e3e8f1;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #0d1b3a;">Trip details</h2>
                                
                                <!-- Info Rows -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #e3e8f1;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #5b6475; font-weight: 400;">Check-in</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #0d1b3a;">${booking.checkInDate}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #e3e8f1;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #5b6475; font-weight: 400;">Check-out</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #0d1b3a;">${booking.checkOutDate}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #e3e8f1;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #5b6475; font-weight: 400;">Guests</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #0d1b3a;">${booking.guestCount} ${booking.guestCount === 1 ? 'guest' : 'guests'}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0 0 0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #5b6475; font-weight: 400;">Nights</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #0d1b3a;">${booking.nights} ${booking.nights === 1 ? 'night' : 'nights'}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Total Section -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 20px;">
                                    <tr>
                                        <td style="background-color: #0047ab; padding: 16px 20px; border-radius: 10px; text-align: center;">
                                            <!--[if mso]>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="text-align: center;">
                                            <![endif]-->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="text-align: center;">
                                                        ${booking.meetsMinStay ? `
                                                        <div style="font-size: 12px; color: #ffffff; margin-bottom: 2px; font-weight: 500; opacity: 0.9;">Total payout</div>
                                                        <div style="font-size: 28px; font-weight: 700; color: #ffffff;">${formatPounds(booking.totalPrice)}</div>
                                                        ${booking.discountAmount && booking.discountAmount > 0 ? `<div style="font-size: 12px; color: #ffffff; margin-top: 4px; opacity: 0.9;">After ${booking.offersAmount && booking.offersAmount > 0 ? `${formatPounds(booking.offersAmount)} of your offers and ` : ''}the ${formatPounds(booking.discountAmount)} direct booking discount</div>` : ''}
                                                        ` : `
                                                        <div style="font-size: 12px; color: #ffffff; margin-bottom: 2px; font-weight: 500; opacity: 0.9;">Pricing</div>
                                                        <div style="font-size: 20px; font-weight: 700; color: #ffffff;">Special rates apply</div>
                                                        <div style="font-size: 12px; color: #ffffff; margin-top: 4px; opacity: 0.9;">Guest does not meet minimum stay requirements</div>
                                                        `}
                                                    </td>
                                                </tr>
                                            </table>
                                            <!--[if mso]>
                                                    </td>
                                                </tr>
                                            </table>
                                            <![endif]-->
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        <!-- Guest Section -->
                        <tr>
                            <td style="padding: 40px; border-bottom: 1px solid #e3e8f1;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #0d1b3a;">Guest Information</h2>
                                
                                <!-- Guest Card -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 16px; border: 1px solid #e3e8f1;">
                                    <tr>
                                        <td style="padding: 32px;">
                                            
                                            <!-- Guest Info Rows -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="padding: 12px 0; border-bottom: 1px solid #e3e8f1;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #5b6475; font-weight: 400;">Name</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #0d1b3a;">${escapeHtml(guest.name)}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td style="padding: 12px 0; border-bottom: 1px solid #e3e8f1;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #5b6475; font-weight: 400;">Email</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #0d1b3a;">${escapeHtml(guest.email)}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td style="padding: 12px 0 0 0;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #5b6475; font-weight: 400;">Phone</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #0d1b3a;">${escapeHtml(guest.phone)}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                            
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        ${booking.extras && booking.extras.length > 0 ? `
                        <tr>
                            <td style="padding: 0 40px 24px; font-size: 15px; color: #0d1b3a;">
                                <strong>Extras requested:</strong> ${booking.extras.map((extra) => escapeHtml(extra.name)).join(', ')}
                            </td>
                        </tr>` : ''}
                        ${message ? `
                        <!-- Message Section -->
                        <tr>
                            <td style="padding: 40px; border-bottom: 1px solid #e3e8f1;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #0d1b3a;">Message from guest</h2>
                                
                                <!-- Message Container -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                    <tr>
                                        <td style="padding: 24px;">
                                            <div style="font-size: 16px; color: #2b3550; line-height: 1.6; font-style: italic; margin: 0;">${escapeHtml(message)}</div>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        ` : ''}
                        
                        <!-- Property Section -->
                        <tr>
                            <td style="padding: 40px;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #0d1b3a;">Your listing</h2>
                                
                                <!-- Property Info -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding: 16px 0 0 0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #5b6475; font-weight: 400;">Property</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #0d1b3a;">${escapeHtml(listing.title)}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Property Stats -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 24px;">
                                    <tr>
                                        <td width="33.33%" style="padding-right: 8px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #0d1b3a; margin-bottom: 4px; line-height: 1;">${listing.guestCount}</div>
                                                        <div style="font-size: 13px; color: #5b6475; font-weight: 500;">Guests</div>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="33.33%" style="padding: 0 4px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #0d1b3a; margin-bottom: 4px; line-height: 1;">${listing.roomCount}</div>
                                                        <div style="font-size: 13px; color: #5b6475; font-weight: 500;">Bedrooms</div>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="33.33%" style="padding-left: 8px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #0d1b3a; margin-bottom: 4px; line-height: 1;">${listing.bathroomCount}</div>
                                                        <div style="font-size: 13px; color: #5b6475; font-weight: 500;">Bathrooms</div>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        <!-- Footer -->
                        <tr>
                            <td style="padding: 40px; text-align: center; border-top: 1px solid #e3e8f1;">
                                
                                <h3 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #0d1b3a;">What's next?</h3>
                                
                                <!-- Steps Container -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 400px; margin: 0 auto 40px auto;">
                                    <tr>
                                        <td style="padding-bottom: 12px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #0047ab; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">1</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #0d1b3a; font-weight: 400; line-height: 1.5; margin-top: 2px;">Reply to this email to connect with ${escapeHtml(guest.name)}</div>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding-bottom: 12px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #0047ab; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">2</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #0d1b3a; font-weight: 400; line-height: 1.5; margin-top: 2px;">Accept the booking and block these dates in your calendar</div>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f3f7fd; border-radius: 12px; border: 1px solid #e3e8f1;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #0047ab; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">3</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #0d1b3a; font-weight: 400; line-height: 1.5; margin-top: 2px;">Send confirmation details to your guest</div>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Footer Brand -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #e3e8f1; padding-top: 32px;">
                                    <tr>
                                        <td style="text-align: center; padding-bottom: 12px;">
                                            <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="120" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="text-align: center;">
                                            <div style="font-size: 14px; color: #5b6475; font-weight: 400; margin: 0;">Holiday homes in Maidenhead</div>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                    </table>
                    
                </td>
            </tr>
        </table>
        
    </body>
    </html>
  `;
}

interface BookingDecisionEmailProps {
  imageSrc?: string | null; // the home's cover photo
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  totalPrice: number;
  // Direct booking discount already taken off totalPrice (older requests have none)
  discountAmount?: number | null;
  offersAmount?: number | null; // host offers included in totalPrice
  offerSummary?: string | null;
  cleaningFee?: number | null; // included in totalPrice
  extras?: { name: string; amount: number }[] | null; // included in totalPrice
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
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

const decisionCopy = {
  PENDING: {
    title: 'We have received your booking request',
    body: 'Thank you. The host will review your request and reply by email. Your booking is not confirmed until the host accepts it.',
  },
  ACCEPTED: {
    title: 'Your booking request has been accepted',
    body: 'Good news: the host has accepted your request. Your booking is confirmed once payment arrives. We will email your door code and arrival details 30 minutes before check-in.',
  },
  DECLINED: {
    title: 'Your booking request was declined',
    body: 'Unfortunately the host is unable to accept your request for these dates.',
  },
  CANCELLED: {
    title: 'Your booking has been cancelled',
    body: 'The host has cancelled this booking. Reply to this email if you have any questions.',
  },
};

// Email to the guest when their request is received, and when the host accepts, declines or cancels it.
export function createBookingDecisionEmail({
  guestName,
  listingTitle,
  checkInDate,
  checkOutDate,
  nights,
  guestCount,
  totalPrice,
  discountAmount,
  offersAmount,
  offerSummary,
  cleaningFee,
  extras,
  status,
  hostMessage,
  payment,
  paidAmount,
  refundAmount,
  cancelledBy,
  imageSrc,
}: BookingDecisionEmailProps): string {
  if (status === 'ACCEPTED' && payment?.payUrl) {
    return createAcceptedPayEmail({
      guestName, listingTitle, imageSrc, checkInDate, checkOutDate, nights, guestCount, totalPrice, discountAmount, offersAmount,
      offerSummary, cleaningFee, extras, hostMessage, payment: { ...payment, payUrl: payment.payUrl },
    });
  }
  const copy = status === 'CANCELLED' && cancelledBy === 'guest'
    ? { title: decisionCopy.CANCELLED.title, body: 'We have cancelled your booking, as you asked. Reply to this email if you have any questions.' }
    : decisionCopy[status];
  const row = (label: string, value: string) => `
    <tr>
      <td style="padding: 8px 0; font-size: 15px; color: #5b6475;">${label}</td>
      <td style="padding: 8px 0; font-size: 15px; font-weight: 600; color: #0d1b3a; text-align: right;">${value}</td>
    </tr>`;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${copy.title}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">${copy.title}</h1>
                    <p style="margin: 0 0 8px 0; font-size: 16px;">Hi ${escapeHtml(guestName)},</p>
                    <p style="margin: 0; font-size: 16px; color: #2b3550;">${copy.body}</p>
                </td>
            </tr>
            ${hostMessage ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 16px 20px; background: #f3f7fd; border-radius: 12px; font-size: 15px; color: #2b3550; white-space: pre-line;"><strong>Message from the host:</strong><br>${escapeHtml(hostMessage)}</div>
                </td>
            </tr>` : ''}
            ${payment ? paymentBlock(payment, totalPrice) : ''}
            ${status === 'PENDING' || status === 'ACCEPTED' ? `
            <tr>
                <td style="padding: 0 40px 24px; font-size: 14px; color: #5b6475;">
                    <strong>Cancellation policy:</strong> ${CANCELLATION_POLICY_SHORT} No refund after that.
                </td>
            </tr>` : ''}
            ${status === 'CANCELLED' && paidAmount ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 16px 20px; border: 1px solid #e3e8f1; border-radius: 12px; font-size: 15px; color: #2b3550;"><strong>About your payment:</strong> ${refundText(paidAmount, refundAmount, cancelledBy)}</div>
                </td>
            </tr>` : ''}
            <tr>
                <td style="padding: 0 40px 40px;">
                    <div style="padding: 20px 24px; background: #f3f7fd; border: 1px solid #e3e8f1; border-radius: 14px;">
                    <div style="font-size: 18px; font-weight: 800; color: #0d1b3a; margin-bottom: 4px;">Your stay</div>
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                        ${row('Property', escapeHtml(listingTitle))}
                        ${row('Check-in', escapeHtml(checkInDate))}
                        ${row('Check-out', escapeHtml(checkOutDate))}
                        ${row('Nights', String(nights))}
                        ${row('Guests', String(guestCount))}
                        ${offersAmount && offersAmount > 0 ? row(offerSummary ? escapeHtml(offerSummary) : 'Offers', `−${formatPounds(offersAmount)}`) : ''}
                        ${discountAmount && discountAmount > 0 ? row('Direct booking discount', `−${formatPounds(discountAmount)}`) : ''}
                        ${cleaningFee && cleaningFee > 0 ? row('Cleaning fee', formatPounds(cleaningFee)) : ''}
                        ${(extras ?? []).map((extra) => row(escapeHtml(extra.name), formatPounds(extra.amount))).join('')}
                        ${row('Total', `${formatPounds(totalPrice)}`)}
                    </table>
                    </div>
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

function refundText(paid: number, refund: number | null | undefined, cancelledBy: 'guest' | 'host' | null | undefined): string {
  const youPaid = `you paid ${formatPounds(paid)} for this booking.`;
  if (refund === null || refund === undefined) return `${youPaid} We will contact you about your refund.`;
  const how = 'We will pay it back the same way you paid, within 14 days.';
  if (cancelledBy !== 'guest') return `${youPaid} You will get a full refund of ${formatPounds(refund)}. ${how}`;
  if (refund <= 0) return `${youPaid} Under our cancellation policy, no refund is due this close to check-in.`;
  return `${youPaid} Under our cancellation policy your refund is ${formatPounds(refund)}. ${how}`;
}

function detailRow(label: string, value: string): string {
  return `
    <tr>
      <td style="padding: 8px 0; font-size: 15px; color: #5b6475; vertical-align: top;">${label}</td>
      <td style="padding: 8px 0; font-size: 15px; font-weight: 600; color: #0d1b3a; text-align: right;">${value}</td>
    </tr>`;
}

function paymentBlock(
  payment: NonNullable<BookingDecisionEmailProps['payment']>,
  totalPrice: number
): string {
  const bank = payment.bank;
  return `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 20px; border: 1px solid #e3e8f1; border-radius: 12px;">
                        <h2 style="margin: 0 0 8px 0; font-size: 18px;">How to pay</h2>
                        ${bank ? `
                        <p style="margin: 0 0 12px 0; font-size: 15px; color: #2b3550;">Please pay by bank transfer and use the reference below so we can match your payment. Your booking is confirmed once payment arrives.</p>
                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                            ${detailRow('Amount', `${formatPounds(totalPrice)}`)}
                            ${detailRow('Reference', escapeHtml(payment.reference))}
                            ${detailRow('Account name', escapeHtml(bank.accountName))}
                            ${detailRow('Sort code', escapeHtml(bank.sortCode))}
                            ${detailRow('Account number', escapeHtml(bank.accountNumber))}
                        </table>` : `
                        <p style="margin: 0; font-size: 15px; color: #2b3550;">The host will send you bank details shortly. Please use the reference <strong>${escapeHtml(payment.reference)}</strong> when you pay ${formatPounds(totalPrice)}.</p>`}
                        ${payment.dueBy ? `<p style="margin: 12px 0 0 0; font-size: 15px; color: #b45309;"><strong>Please pay by ${escapeHtml(payment.dueBy)}.</strong> If payment hasn't arrived by then, we may cancel the booking and release the dates.</p>` : ''}
                    </div>
                </td>
            </tr>`;
}

type AcceptedPayEmailProps = Pick<
  BookingDecisionEmailProps,
  'guestName' | 'listingTitle' | 'imageSrc' | 'checkInDate' | 'checkOutDate' | 'nights' | 'guestCount' | 'totalPrice' | 'discountAmount'
  | 'offersAmount' | 'offerSummary' | 'cleaningFee' | 'extras' | 'hostMessage'
> & { payment: NonNullable<BookingDecisionEmailProps['payment']> & { payUrl: string } };

// Email photos: the site's own files need the full address, and Cloudinary
// originals can be several megabytes, so ask for one the right size.
export function emailPhotoUrl(imageSrc: string): string {
  if (imageSrc.startsWith('/')) return `${siteUrl()}${imageSrc}`;
  return imageSrc.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, '$1c_fill,w_1120,h_560,q_auto,f_jpg/');
}

// An accepted request the guest can pay online: the stay, the amount and one
// button first, then bank details and the breakdown for anyone who wants them.
function createAcceptedPayEmail({
  guestName, listingTitle, imageSrc, checkInDate, checkOutDate, nights, guestCount, totalPrice, discountAmount, offersAmount,
  offerSummary, cleaningFee, extras, hostMessage, payment,
}: AcceptedPayEmailProps): string {
  const { bank, dueBy, payUrl, reference } = payment;
  const heading = (text: string) => `<h2 style="margin: 0 0 6px 0; font-size: 18px; font-weight: 800; color: #0d1b3a;">${text}</h2>`;
  const section = (content: string) => `
            <tr>
                <td style="padding: 28px 28px 0;">${content}</td>
            </tr>`;
  const table = (rows: string) => `<table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">${rows}</table>`;
  const day = (label: string, date: string) => `
                            <td width="50%" style="vertical-align: top; padding-right: 12px;">
                                <div style="font-size: 14px; color: #5b6475;">${label}</div>
                                <div style="font-size: 16px; font-weight: 700; color: #0d1b3a;">${escapeHtml(date).replace(/^(\w+),? /, '$1<br>')}</div>
                            </td>`;
  // The nights before anything was added or taken off, so the lines add up
  const extrasTotal = (extras ?? []).reduce((sum, extra) => sum + extra.amount, 0);
  const nightsPrice = roundMoney(totalPrice + (offersAmount ?? 0) + (discountAmount ?? 0) - (cleaningFee ?? 0) - extrasTotal);
  const breakdown = [
    detailRow(`${nights} ${nights === 1 ? 'night' : 'nights'}`, formatPounds(nightsPrice)),
    offersAmount && offersAmount > 0 ? detailRow(offerSummary ? escapeHtml(offerSummary) : 'Offers', `−${formatPounds(offersAmount)}`) : '',
    discountAmount && discountAmount > 0 ? detailRow('Direct booking discount', `−${formatPounds(discountAmount)}`) : '',
    cleaningFee && cleaningFee > 0 ? detailRow('Cleaning fee', formatPounds(cleaningFee)) : '',
    ...(extras ?? []).map((extra) => detailRow(escapeHtml(extra.name), formatPounds(extra.amount))),
  ].join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your request is accepted</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.5; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 560px; margin: 0 auto;">
            <tr>
                <td style="padding: 28px 28px 20px;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="130" style="display: block; border: 0; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 28px 20px;">
                    <h1 style="margin: 0 0 8px 0; font-size: 28px; font-weight: 800; line-height: 1.2; color: #0d1b3a;">Your request is accepted</h1>
                    <p style="margin: 0; font-size: 16px; color: #2b3550;">Hi ${escapeHtml(guestName)}, we'd love to have you. Pay${dueBy ? ` by <strong style="color: #0d1b3a;">${escapeHtml(dueBy)}</strong>` : ''} to confirm your stay.</p>
                </td>
            </tr>
            ${imageSrc ? `
            <tr>
                <td style="padding: 0 28px;">
                    <img src="${escapeHtml(emailPhotoUrl(imageSrc))}" alt="${escapeHtml(listingTitle)}" width="504" style="display: block; border: 0; width: 100%; height: auto; border-radius: 16px;">
                </td>
            </tr>` : ''}
            <tr>
                <td style="padding: 18px 28px 0;">
                    <div style="font-size: 20px; font-weight: 800; color: #0d1b3a;">${escapeHtml(listingTitle)}</div>
                    <div style="margin-bottom: 14px; font-size: 15px; color: #5b6475;">${nights} ${nights === 1 ? 'night' : 'nights'}, ${guestCount} ${guestCount === 1 ? 'guest' : 'guests'}</div>
                    ${table(`<tr>${day('Check-in', checkInDate)}${day('Check-out', checkOutDate)}</tr>`)}
                </td>
            </tr>
            <tr>
                <td style="padding: 24px 28px 0;">
                    <a href="${escapeHtml(payUrl)}" style="display: block; padding: 16px 20px; background: #0047ab; color: #ffffff; text-align: center; text-decoration: none; border-radius: 12px; font-size: 17px; font-weight: 700;">Pay ${formatPounds(totalPrice)}</a>
                    <p style="margin: 10px 0 0 0; font-size: 14px; color: #5b6475; text-align: center;">Card, Apple Pay or Google Pay</p>
                </td>
            </tr>
            ${hostMessage ? section(`${heading('A note from us')}<div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(hostMessage)}</div>`) : ''}
            ${bank ? section(`${heading('Prefer a bank transfer?')}
                    <p style="margin: 0 0 6px 0; font-size: 15px; color: #2b3550;">Send ${formatPounds(totalPrice)} with your reference, so we know it's you.</p>
                    ${table(`
                            ${detailRow('Reference', escapeHtml(reference))}
                            ${detailRow('Account name', escapeHtml(bank.accountName))}
                            ${detailRow('Sort code', escapeHtml(bank.sortCode))}
                            ${detailRow('Account number', escapeHtml(bank.accountNumber))}`)}`) : ''}
            ${section(`${heading("What's in the price")}${table(`${breakdown}${detailRow('Total', formatPounds(totalPrice))}`)}`)}
            <tr>
                <td style="padding: 28px 28px 40px; font-size: 14px; color: #5b6475;">
                    <p style="margin: 0 0 8px 0;">Once you've paid, we'll email your receipt with the address. Your door code follows 30 minutes before check-in.${dueBy ? " If we haven't received your payment in time, we may release the dates." : ''}</p>
                    <p style="margin: 0;"><strong>Cancelling:</strong> ${CANCELLATION_POLICY_SHORT} No refund after that.${bank ? '' : ` Your reference is ${escapeHtml(reference)}.`}</p>
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

interface CheckInEmailProps {
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  doorCode: string;
  reference?: string | null;
  info: {
    address?: string | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    arrivalInstructions?: string | null;
    houseRules?: string | null;
    wifiName?: string | null;
    wifiPassword?: string | null;
  } | null;
}

// Sent to the guest on check-in day, only once the booking is paid (#59).
export function createCheckInEmail({
  guestName,
  listingTitle,
  checkInDate,
  checkOutDate,
  doorCode,
  reference,
  info,
}: CheckInEmailProps): string {
  const rows = [
    info?.address ? detailRow('Address', escapeHtml(info.address).replace(/\n/g, '<br>')) : '',
    detailRow('Check-in', `${escapeHtml(checkInDate)}${info?.checkInTime ? ` from ${escapeHtml(info.checkInTime)}` : ''}`),
    detailRow('Check-out', `${escapeHtml(checkOutDate)}${info?.checkOutTime ? ` by ${escapeHtml(info.checkOutTime)}` : ''}`),
    info?.wifiName ? detailRow('Wi-Fi network', escapeHtml(info.wifiName)) : '',
    info?.wifiPassword ? detailRow('Wi-Fi password', escapeHtml(info.wifiPassword)) : '',
    reference ? detailRow('Booking reference', escapeHtml(reference)) : '',
  ].join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Your check-in details</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">Your check-in details</h1>
                    <p style="margin: 0; font-size: 16px;">Hi ${escapeHtml(guestName)}, here is everything you need for your stay at ${escapeHtml(listingTitle)}.</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 20px; background: #f3f7fd; border-radius: 12px; text-align: center;">
                        <div style="font-size: 14px; color: #5b6475;">Lockbox code</div>
                        <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; font-family: 'Courier New', monospace;">${escapeHtml(doorCode)}</div>
                    </div>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #e3e8f1;">
                        ${rows}
                    </table>
                </td>
            </tr>
            ${info?.arrivalInstructions ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">Getting there and arriving</h2>
                    <div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(info.arrivalInstructions)}</div>
                </td>
            </tr>` : ''}
            ${info?.houseRules ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">House rules</h2>
                    <div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(info.houseRules)}</div>
                </td>
            </tr>` : ''}
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #5b6475;">
                    Please keep this code private. Reply to this email if you need anything during your stay.
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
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
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="utf-8"><title>Set the lockbox for ${escapeHtml(guestName)}</title></head>
    <body style="margin: 0; padding: 24px; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <div style="max-width: 600px; margin: 0 auto;">
            <h1 style="font-size: 22px; margin: 0 0 12px 0;">Set the lockbox for ${escapeHtml(guestName)}</h1>
            <p style="margin: 0 0 12px 0;">${escapeHtml(guestName)} checks in to ${escapeHtml(listingTitle)} on ${escapeHtml(checkInDate)}.</p>
            ${doorCode && codeFromPrevious
              ? `<p style="margin: 0 0 12px 0;">No new code is set, so the guest will be sent the last one used on this website: <strong style="font-family: 'Courier New', monospace; font-size: 20px; letter-spacing: 3px;">${escapeHtml(doorCode)}</strong>. If the lockbox has been changed since, for example for an Airbnb guest, enter the current code on the Bookings page.</p>`
              : doorCode
              ? `<p style="margin: 0 0 12px 0;">Set the lockbox to <strong style="font-family: 'Courier New', monospace; font-size: 20px; letter-spacing: 3px;">${escapeHtml(doorCode)}</strong>.</p>`
              : `<p style="margin: 0 0 12px 0;"><strong>No door code is set yet.</strong> Generate or enter one on the Bookings page, or the guest won't get their check-in email.</p>`}
            ${paid ? '' : `<p style="margin: 0 0 12px 0;"><strong>Payment hasn't been marked as received.</strong> The guest only gets the code once you mark the booking as paid.</p>`}
            <p style="margin: 0;"><a href="${escapeHtml(requestsUrl)}">Open bookings</a></p>
        </div>
    </body>
    </html>
  `;
}

interface VerifyEmailProps {
  name?: string | null;
  verifyUrl: string;
  expiresInHours: number;
}

// Sent when someone signs up with an email and password, and again if they
// try to sign in before confirming their address.
export function createVerifyEmailEmail({ name, verifyUrl, expiresInHours }: VerifyEmailProps): string {
  const url = escapeHtml(verifyUrl);
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Confirm your email</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">Confirm your email</h1>
                    <p style="margin: 0; font-size: 16px;">Hi${name ? ` ${escapeHtml(name)}` : ''}, please confirm this is your email address to finish setting up your Maidenhead Central account.</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px; text-align: center;">
                    <a href="${url}" style="display: inline-block; padding: 14px 28px; background: #0d1b3a; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 16px; font-weight: 600;">Confirm email</a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #5b6475;">
                    This link works for ${expiresInHours} hours. If the button doesn't work, copy this link into your browser:<br>
                    <a href="${url}" style="color: #5b6475; word-break: break-all;">${url}</a><br><br>
                    If you didn't create an account, you can ignore this email.
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

interface PasswordResetEmailProps {
  name?: string | null;
  resetUrl: string;
  expiresInMinutes: number;
  /** false for accounts made with Google, which have no password yet */
  hasPassword?: boolean;
}

export function createPasswordResetEmail({ name, resetUrl, expiresInMinutes, hasPassword = true }: PasswordResetEmailProps): string {
  const url = escapeHtml(resetUrl);
  const title = hasPassword ? 'Reset your password' : 'Set a password';
  const intro = hasPassword
    ? 'someone asked to reset the password for your Maidenhead Central account. Choose a new one below.'
    : "someone asked to reset the password for your Maidenhead Central account. You signed up with Google, so there's no password yet. You can keep using the Google button to log in, or choose a password below to log in with your email too.";
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">${title}</h1>
                    <p style="margin: 0; font-size: 16px;">Hi${name ? ` ${escapeHtml(name)}` : ''}, ${intro}</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px; text-align: center;">
                    <a href="${url}" style="display: inline-block; padding: 14px 28px; background: #0d1b3a; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 16px; font-weight: 600;">${hasPassword ? 'Choose a new password' : 'Choose a password'}</a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #5b6475;">
                    This link works once, for ${expiresInMinutes} minutes. If the button doesn't work, copy this link into your browser:<br>
                    <a href="${url}" style="color: #5b6475; word-break: break-all;">${url}</a><br><br>
                    If you didn't ask for this, you can ignore this email. ${hasPassword ? "Your password won't change." : 'Nothing about your account will change.'}
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

interface PaymentReceiptEmailProps {
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  amount: number;
  reference?: string | null;
  paidOn: string;
  // Where and when: sent with the receipt so guests can plan; the door code and Wi-Fi come 30 minutes before check-in
  stay?: {
    address?: string | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    arrivalInstructions?: string | null;
    houseRules?: string | null;
  } | null;
}

// Sent to the guest when the host marks their bank transfer as received (#60).
export function createPaymentReceiptEmail({
  guestName,
  listingTitle,
  checkInDate,
  checkOutDate,
  nights,
  guestCount,
  amount,
  reference,
  paidOn,
  stay,
}: PaymentReceiptEmailProps): string {
  const rows = [
    detailRow('Amount received', `${formatPounds(amount)}`),
    detailRow('Received on', escapeHtml(paidOn)),
    reference ? detailRow('Booking reference', escapeHtml(reference)) : '',
    detailRow('Property', escapeHtml(listingTitle)),
    stay?.address ? detailRow('Address', escapeHtml(stay.address).replace(/\n/g, '<br>')) : '',
    detailRow('Check-in', `${escapeHtml(checkInDate)}${stay?.checkInTime ? ` from ${escapeHtml(stay.checkInTime)}` : ''}`),
    detailRow('Check-out', `${escapeHtml(checkOutDate)}${stay?.checkOutTime ? ` by ${escapeHtml(stay.checkOutTime)}` : ''}`),
    detailRow('Nights', String(nights)),
    detailRow('Guests', String(guestCount)),
  ].join('');

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Payment received</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">Payment received: your booking is confirmed</h1>
                    <p style="margin: 0 0 8px 0; font-size: 16px;">Hi ${escapeHtml(guestName)},</p>
                    <p style="margin: 0; font-size: 16px; color: #2b3550;">Thank you, we have received your payment. Keep this email as your receipt. Below are the address and times for your stay. Thirty minutes before check-in we will email your door code and the Wi-Fi details.</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #e3e8f1;">
                        ${rows}
                    </table>
                </td>
            </tr>
            ${stay?.arrivalInstructions ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">Getting there and arriving</h2>
                    <div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(stay.arrivalInstructions)}</div>
                </td>
            </tr>` : ''}
            ${stay?.houseRules ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">House rules</h2>
                    <div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(stay.houseRules)}</div>
                </td>
            </tr>` : ''}
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #5b6475;">
                    Reply to this email if anything about your booking needs to change.
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

// ---- Emails around a stay: 8 days before, evening before check-out, after check-out ----

function textSection(title: string, text: string | null | undefined): string {
  if (!text) return '';
  return `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">${escapeHtml(title)}</h2>
                    <div style="font-size: 15px; color: #2b3550; white-space: pre-line;">${escapeHtml(text)}</div>
                </td>
            </tr>`;
}

function guestEmailShell(title: string, heading: string, intro: string, body: string, footer: string): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${escapeHtml(title)}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #0d1b3a;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="${emailLogoUrl()}" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 800; line-height: 1.25; color: #0d1b3a;">${escapeHtml(heading)}</h1>
                    <p style="margin: 0; font-size: 16px; color: #2b3550;">${intro}</p>
                </td>
            </tr>
            ${body}
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #5b6475;">${footer}</td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

function bookDirectBlock(siteUrl: string, discountPercent: number): string {
  const url = escapeHtml(siteUrl);
  return `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 20px; background: #f3f7fd; border-radius: 12px;">
                        <div style="font-size: 17px; font-weight: 700; margin-bottom: 4px;">Stay with us again</div>
                        <div style="font-size: 15px; color: #2b3550;">Book direct on our website for ${discountPercent}% off every stay. We have homes of different sizes around Maidenhead, and friends and family are very welcome.</div>
                        <a href="${url}" style="display: inline-block; margin-top: 12px; padding: 12px 22px; background: #0047AB; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 15px; font-weight: 600;">See our homes</a>
                    </div>
                </td>
            </tr>`;
}

interface StayEmailBase {
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  reference?: string | null;
}

export function createPreArrivalEmail({
  guestName, listingTitle, checkInDate, checkOutDate, reference, info,
}: StayEmailBase & {
  info: { address?: string | null; checkInTime?: string | null; checkOutTime?: string | null; arrivalInstructions?: string | null; houseRules?: string | null } | null;
}): string {
  const rows = [
    info?.address ? detailRow('Address', escapeHtml(info.address).replace(/\n/g, '<br>')) : '',
    detailRow('Check-in', `${escapeHtml(checkInDate)}${info?.checkInTime ? ` from ${escapeHtml(info.checkInTime)}` : ''}`),
    detailRow('Check-out', `${escapeHtml(checkOutDate)}${info?.checkOutTime ? ` by ${escapeHtml(info.checkOutTime)}` : ''}`),
    reference ? detailRow('Booking reference', escapeHtml(reference)) : '',
  ].join('');
  const body = `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #e3e8f1;">${rows}</table>
                </td>
            </tr>
            ${textSection('Getting there and arriving', info?.arrivalInstructions)}
            ${textSection('House rules', info?.houseRules)}`;
  return guestEmailShell(
    'Your stay is almost here',
    "It's almost time!",
    `Hi ${escapeHtml(guestName)}, your stay at ${escapeHtml(listingTitle)} is coming up. Here is everything you need to plan your arrival. We'll email your door code and the Wi-Fi details 30 minutes before check-in.`,
    body,
    'Reply to this email if you have any questions before you arrive.'
  );
}

export function createCheckoutReminderEmail({
  guestName, listingTitle, checkOutDate, checkOutTime, checkoutNotes, siteUrl, discountPercent,
}: Omit<StayEmailBase, 'checkInDate' | 'reference'> & {
  checkOutTime?: string | null; checkoutNotes?: string | null; siteUrl: string; discountPercent: number;
}): string {
  return guestEmailShell(
    'Check-out tomorrow',
    'Check-out is tomorrow',
    `Hi ${escapeHtml(guestName)}, we hope you're enjoying ${escapeHtml(listingTitle)}. Check-out is tomorrow, ${escapeHtml(checkOutDate)}, by <strong>${escapeHtml(checkOutTime || DEFAULT_CHECK_OUT)}</strong>. If you're leaving earlier, it helps us to know.`,
    `${textSection('Before you leave', checkoutNotes)}${bookDirectBlock(siteUrl, discountPercent)}`,
    'Reply to this email if you need anything before you go.'
  );
}

export function createThankYouEmail({
  guestName, listingTitle, thankYouNote, siteUrl, discountPercent,
}: Pick<StayEmailBase, 'guestName' | 'listingTitle'> & { thankYouNote?: string | null; siteUrl: string; discountPercent: number }): string {
  return guestEmailShell(
    'Thank you for staying',
    'Thank you for staying with us',
    `Hi ${escapeHtml(guestName)}, thank you for choosing ${escapeHtml(listingTitle)}. We're a small family business and we hope you had a wonderful stay.`,
    `${thankYouNote ? textSection('A note from us', thankYouNote) : ''}${bookDirectBlock(siteUrl, discountPercent)}`,
    "If anything wasn't right, reply to this email and tell us. We fix things as soon as we know about them."
  );
}

const DEFAULT_CHECK_OUT = '10:00';
