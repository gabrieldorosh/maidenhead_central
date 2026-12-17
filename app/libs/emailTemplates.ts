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
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #222222; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
        
        <!-- Email Wrapper -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
            <tr>
                <td>
                    
                    <!-- Email Container -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
                        
                        <!-- Header -->
                        <tr>
                            <td style="padding: 40px 40px 32px; border-bottom: 1px solid #f0f0f0;">
                                
                                <!-- Brand Section -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding-bottom: 32px; text-align: center;">
                                            <img src="https://maidenhead-central.vercel.app/images/logo.png" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Header Content -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td>
                                            <h1 style="margin: 0 0 8px 0; font-size: 32px; font-weight: 700; color: #222222; letter-spacing: -0.02em; line-height: 1.2;">New booking request</h1>
                                            <p style="margin: 0; font-size: 18px; color: #717171; font-weight: 400; line-height: 1.5;">You have a new inquiry for <strong style="font-weight: 600; color: #222222;">${escapeHtml(listing.title)}</strong></p>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        <!-- Trip Details Section -->
                        <tr>
                            <td style="padding: 40px; border-bottom: 1px solid #f0f0f0;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #222222; letter-spacing: -0.01em;">Trip details</h2>
                                
                                <!-- Info Rows -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #f0f0f0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Check-in</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${booking.checkInDate}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #f0f0f0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Check-out</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${booking.checkOutDate}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #f0f0f0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Guests</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${booking.guestCount} ${booking.guestCount === 1 ? 'guest' : 'guests'}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0 0 0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Nights</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${booking.nights} ${booking.nights === 1 ? 'night' : 'nights'}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Total Section -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 20px;">
                                    <tr>
                                        <td style="background-color: #2563eb; padding: 16px 20px; border-radius: 10px; text-align: center;">
                                            <!--[if mso]>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="text-align: center;">
                                            <![endif]-->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="text-align: center;">
                                                        ${booking.meetsMinStay ? `
                                                        <div style="font-size: 12px; color: #ffffff; margin-bottom: 2px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.9;">TOTAL PAYOUT</div>
                                                        <div style="font-size: 28px; font-weight: 700; color: #ffffff; letter-spacing: -0.01em;">£${booking.totalPrice}</div>
                                                        ` : `
                                                        <div style="font-size: 12px; color: #ffffff; margin-bottom: 2px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px; opacity: 0.9;">PRICING</div>
                                                        <div style="font-size: 20px; font-weight: 700; color: #ffffff; letter-spacing: -0.01em;">Special rates apply</div>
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
                            <td style="padding: 40px; border-bottom: 1px solid #f0f0f0;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #222222; letter-spacing: -0.01em;">Guest Information</h2>
                                
                                <!-- Guest Card -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 16px; border: 1px solid #f0f0f0;">
                                    <tr>
                                        <td style="padding: 32px;">
                                            
                                            <!-- Guest Info Rows -->
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="padding: 12px 0; border-bottom: 1px solid #e8e8e8;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #717171; font-weight: 400;">Name</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #222222;">${escapeHtml(guest.name)}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td style="padding: 12px 0; border-bottom: 1px solid #e8e8e8;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #717171; font-weight: 400;">Email</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #222222;">${escapeHtml(guest.email)}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                                <tr>
                                                    <td style="padding: 12px 0 0 0;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 15px; color: #717171; font-weight: 400;">Phone</td>
                                                                <td style="text-align: right; font-size: 15px; font-weight: 600; color: #222222;">${escapeHtml(guest.phone)}</td>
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
                        
                        ${message ? `
                        <!-- Message Section -->
                        <tr>
                            <td style="padding: 40px; border-bottom: 1px solid #f0f0f0;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #222222; letter-spacing: -0.01em;">Message from guest</h2>
                                
                                <!-- Message Container -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
                                    <tr>
                                        <td style="padding: 24px;">
                                            <div style="font-size: 16px; color: #374151; line-height: 1.6; font-style: italic; margin: 0;">${escapeHtml(message)}</div>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        ` : ''}
                        
                        <!-- Property Section -->
                        <tr>
                            <td style="padding: 40px;">
                                <h2 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #222222; letter-spacing: -0.01em;">Your listing</h2>
                                
                                <!-- Property Info -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="padding: 16px 0; border-bottom: 1px solid #f0f0f0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Property</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${escapeHtml(listing.title)}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="padding: 16px 0 0 0;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td style="font-size: 16px; color: #717171; font-weight: 400;">Location</td>
                                                    <td style="text-align: right; font-size: 16px; font-weight: 600; color: #222222;">${listing.locationValue}</td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Property Stats -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 24px;">
                                    <tr>
                                        <td width="33.33%" style="padding-right: 8px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #222222; margin-bottom: 4px; line-height: 1;">${listing.guestCount}</div>
                                                        <div style="font-size: 13px; color: #717171; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px;">GUESTS</div>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="33.33%" style="padding: 0 4px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #222222; margin-bottom: 4px; line-height: 1;">${listing.roomCount}</div>
                                                        <div style="font-size: 13px; color: #717171; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px;">BEDROOMS</div>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                        <td width="33.33%" style="padding-left: 8px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 24px 20px; text-align: center;">
                                                        <div style="font-size: 28px; font-weight: 700; color: #222222; margin-bottom: 4px; line-height: 1;">${listing.bathroomCount}</div>
                                                        <div style="font-size: 13px; color: #717171; font-weight: 500; text-transform: uppercase; letter-spacing: 0.5px;">BATHROOMS</div>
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
                            <td style="padding: 40px; text-align: center; border-top: 1px solid #f0f0f0;">
                                
                                <h3 style="margin: 0 0 24px 0; font-size: 22px; font-weight: 600; color: #222222;">What's next?</h3>
                                
                                <!-- Steps Container -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 400px; margin: 0 auto 40px auto;">
                                    <tr>
                                        <td style="padding-bottom: 12px;">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #2563eb; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">1</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #222222; font-weight: 400; line-height: 1.5; margin-top: 2px;">Reply to this email to connect with ${escapeHtml(guest.name)}</div>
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
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #2563eb; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">2</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #222222; font-weight: 400; line-height: 1.5; margin-top: 2px;">Accept the booking and block these dates in your calendar</div>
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
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: #f9f9f9; border-radius: 12px; border: 1px solid #f0f0f0;">
                                                <tr>
                                                    <td style="padding: 20px 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="vertical-align: top; padding-right: 16px;">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background: #2563eb; border-radius: 50%; width: 28px; height: 28px;">
                                                                        <tr>
                                                                            <td style="text-align: center; vertical-align: middle; font-size: 14px; font-weight: 600; color: white; line-height: 28px;">3</td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                                <td style="vertical-align: top;">
                                                                    <div style="font-size: 15px; color: #222222; font-weight: 400; line-height: 1.5; margin-top: 2px;">Send confirmation details to your guest</div>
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
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #f0f0f0; padding-top: 32px;">
                                    <tr>
                                        <td style="text-align: center; padding-bottom: 12px;">
                                            <img src="https://maidenhead-central.vercel.app/images/logo.png" alt="Maidenhead Central" width="120" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                                        </td>
                                    </tr>
                                    <tr>
                                        <td style="text-align: center;">
                                            <div style="font-size: 14px; color: #717171; font-weight: 400; margin: 0;">Premium property management</div>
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
  guestName: string;
  listingTitle: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  totalPrice: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  hostMessage?: string | null;
  // Bank transfer details, included when a request is accepted (#53)
  payment?: {
    reference: string;
    bank: { accountName: string; sortCode: string; accountNumber: string } | null;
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
    body: 'Good news: the host has accepted your request. Your booking is confirmed once payment arrives. On the morning of check-in we will email your door code and arrival details.',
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
  status,
  hostMessage,
  payment,
}: BookingDecisionEmailProps): string {
  const copy = decisionCopy[status];
  const row = (label: string, value: string) => `
    <tr>
      <td style="padding: 8px 0; font-size: 15px; color: #717171;">${label}</td>
      <td style="padding: 8px 0; font-size: 15px; font-weight: 600; color: #222222; text-align: right;">${value}</td>
    </tr>`;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${copy.title}</title>
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #222222;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="https://maidenhead-central.vercel.app/images/logo.png" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 700; line-height: 1.25;">${copy.title}</h1>
                    <p style="margin: 0 0 8px 0; font-size: 16px;">Hi ${escapeHtml(guestName)},</p>
                    <p style="margin: 0; font-size: 16px; color: #374151;">${copy.body}</p>
                </td>
            </tr>
            ${hostMessage ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 16px 20px; background: #f7f7f7; border-radius: 12px; font-size: 15px; color: #374151; white-space: pre-line;"><strong>Message from the host:</strong><br>${escapeHtml(hostMessage)}</div>
                </td>
            </tr>` : ''}
            ${payment ? paymentBlock(payment, totalPrice) : ''}
            <tr>
                <td style="padding: 0 40px 40px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #f0f0f0;">
                        ${row('Property', escapeHtml(listingTitle))}
                        ${row('Check-in', escapeHtml(checkInDate))}
                        ${row('Check-out', escapeHtml(checkOutDate))}
                        ${row('Nights', String(nights))}
                        ${row('Guests', String(guestCount))}
                        ${row('Total', `£${totalPrice}`)}
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}

function detailRow(label: string, value: string): string {
  return `
    <tr>
      <td style="padding: 8px 0; font-size: 15px; color: #717171; vertical-align: top;">${label}</td>
      <td style="padding: 8px 0; font-size: 15px; font-weight: 600; color: #222222; text-align: right;">${value}</td>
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
                    <div style="padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
                        <h2 style="margin: 0 0 8px 0; font-size: 18px;">How to pay</h2>
                        ${bank ? `
                        <p style="margin: 0 0 12px 0; font-size: 15px; color: #374151;">Please pay by bank transfer and use the reference below so we can match your payment. Your booking is confirmed once payment arrives.</p>
                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                            ${detailRow('Amount', `£${totalPrice}`)}
                            ${detailRow('Reference', escapeHtml(payment.reference))}
                            ${detailRow('Account name', escapeHtml(bank.accountName))}
                            ${detailRow('Sort code', escapeHtml(bank.sortCode))}
                            ${detailRow('Account number', escapeHtml(bank.accountNumber))}
                        </table>` : `
                        <p style="margin: 0; font-size: 15px; color: #374151;">The host will send you bank details shortly. Please use the reference <strong>${escapeHtml(payment.reference)}</strong> when you pay £${totalPrice}.</p>`}
                        ${payment.dueBy ? `<p style="margin: 12px 0 0 0; font-size: 15px; color: #b45309;"><strong>Please pay by ${escapeHtml(payment.dueBy)}.</strong> If payment hasn't arrived by then, the booking will be cancelled and the dates released.</p>` : ''}
                    </div>
                </td>
            </tr>`;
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
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #222222;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="https://maidenhead-central.vercel.app/images/logo.png" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 700; line-height: 1.25;">Your check-in details</h1>
                    <p style="margin: 0; font-size: 16px;">Hi ${escapeHtml(guestName)}, here is everything you need for your stay at ${escapeHtml(listingTitle)}.</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <div style="padding: 20px; background: #f7f7f7; border-radius: 12px; text-align: center;">
                        <div style="font-size: 14px; color: #717171;">Lockbox code</div>
                        <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; font-family: 'Courier New', monospace;">${escapeHtml(doorCode)}</div>
                    </div>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-top: 1px solid #f0f0f0;">
                        ${rows}
                    </table>
                </td>
            </tr>
            ${info?.arrivalInstructions ? `
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h2 style="margin: 0 0 8px 0; font-size: 18px;">Getting there and arriving</h2>
                    <div style="font-size: 15px; color: #374151; white-space: pre-line;">${escapeHtml(info.arrivalInstructions)}</div>
                </td>
            </tr>` : ''}
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #717171;">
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
  paid: boolean;
  requestsUrl: string;
}

// Reminds the host, the day before check-in, to set the lockbox (#58).
export function createHostLockboxReminderEmail({
  listingTitle,
  guestName,
  checkInDate,
  doorCode,
  paid,
  requestsUrl,
}: HostLockboxReminderProps): string {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head><meta charset="utf-8"><title>Set the lockbox for ${escapeHtml(guestName)}</title></head>
    <body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #222222;">
        <div style="max-width: 600px; margin: 0 auto;">
            <h1 style="font-size: 22px; margin: 0 0 12px 0;">Set the lockbox for ${escapeHtml(guestName)}</h1>
            <p style="margin: 0 0 12px 0;">${escapeHtml(guestName)} checks in to ${escapeHtml(listingTitle)} on ${escapeHtml(checkInDate)}.</p>
            ${doorCode
              ? `<p style="margin: 0 0 12px 0;">Set the lockbox to <strong style="font-family: 'Courier New', monospace; font-size: 20px; letter-spacing: 3px;">${escapeHtml(doorCode)}</strong>.</p>`
              : `<p style="margin: 0 0 12px 0;"><strong>No door code is set yet.</strong> Generate or enter one on the booking requests page, or the guest won't get their check-in email.</p>`}
            ${paid ? '' : `<p style="margin: 0 0 12px 0;"><strong>Payment hasn't been marked as received.</strong> The guest only gets the code once you mark the booking as paid.</p>`}
            <p style="margin: 0;"><a href="${escapeHtml(requestsUrl)}">Open booking requests</a></p>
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
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; line-height: 1.6; color: #222222;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; margin: 0 auto;">
            <tr>
                <td style="padding: 40px 40px 24px; text-align: center;">
                    <img src="https://maidenhead-central.vercel.app/images/logo.png" alt="Maidenhead Central" width="150" style="display: block; border: 0; margin: 0 auto; max-width: 100%; height: auto;">
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px;">
                    <h1 style="margin: 0 0 12px 0; font-size: 26px; font-weight: 700; line-height: 1.25;">Confirm your email</h1>
                    <p style="margin: 0; font-size: 16px;">Hi${name ? ` ${escapeHtml(name)}` : ''}, please confirm this is your email address to finish setting up your Maidenhead Central account.</p>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 24px; text-align: center;">
                    <a href="${url}" style="display: inline-block; padding: 14px 28px; background: #222222; color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 16px; font-weight: 600;">Confirm email</a>
                </td>
            </tr>
            <tr>
                <td style="padding: 0 40px 40px; font-size: 14px; color: #717171;">
                    This link works for ${expiresInHours} hours. If the button doesn't work, copy this link into your browser:<br>
                    <a href="${url}" style="color: #717171; word-break: break-all;">${url}</a><br><br>
                    If you didn't create an account, you can ignore this email.
                </td>
            </tr>
        </table>
    </body>
    </html>
  `;
}
