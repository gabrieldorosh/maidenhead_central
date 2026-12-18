import { NextResponse } from 'next/server';

import { createMailer } from '@/app/libs/mailer';
import { escapeHtml } from '@/app/libs/bookingRules';
import { publicListingWhere } from '@/app/libs/listingVisibility';
import { getNotificationEmails } from '@/app/libs/notificationEmails.server';
import prisma from '@/app/libs/prismadb';
import { MAX_ENQUIRIES_PER_EMAIL_PER_DAY, MAX_ENQUIRIES_PER_HOUR, validateEnquiry } from '@/app/libs/enquiries';

const resend = createMailer();

// Contact page form: saves the message and emails it to the booking
// notification list, with Reply-To set to the guest so the hosts can just reply.
export async function POST(request: Request) {
    const body = await request.json().catch(() => ({}));

    // Bots fill in every field, including this hidden one; pretend it worked
    if (typeof body?.website === 'string' && body.website.trim()) {
        return NextResponse.json({ ok: true });
    }

    const checked = validateEnquiry(body);
    if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
    const enquiry = checked.value;

    const now = Date.now();
    const [fromThisEmail, inTheLastHour] = await Promise.all([
        prisma.enquiry.count({ where: { email: enquiry.email, createdAt: { gte: new Date(now - 24 * 60 * 60 * 1000) } } }),
        prisma.enquiry.count({ where: { createdAt: { gte: new Date(now - 60 * 60 * 1000) } } }),
    ]);
    if (fromThisEmail >= MAX_ENQUIRIES_PER_EMAIL_PER_DAY || inTheLastHour >= MAX_ENQUIRIES_PER_HOUR) {
        return NextResponse.json({ error: "You've sent us a few messages already. We'll reply soon." }, { status: 429 });
    }

    const listing = enquiry.listingId
        ? await prisma.listing.findFirst({ where: { id: enquiry.listingId, ...publicListingWhere }, select: { id: true, title: true } })
        : null;

    await prisma.enquiry.create({ data: { ...enquiry, listingId: listing?.id ?? null } });

    const to = await getNotificationEmails();
    if (!to.length) {
        console.error('Enquiry email error: no notification emails or ADMIN_EMAILS set');
        return NextResponse.json({ error: "We couldn't send your message just now. Please try again later." }, { status: 502 });
    }

    try {
        const { error } = await resend.emails.send({
            from: `${process.env.EMAIL_FROM_NAME || 'Maidenhead Central'} <${process.env.EMAIL_FROM_ADDRESS}>`,
            to,
            replyTo: [enquiry.email],
            subject: `Enquiry from ${enquiry.name}${listing ? ` - ${listing.title}` : ''}`,
            html: `
                <p><strong>${escapeHtml(enquiry.name)}</strong> sent a message from the contact page. Reply to this email to answer them.</p>
                <p>Email: ${escapeHtml(enquiry.email)}${enquiry.phone ? `<br>Phone: ${escapeHtml(enquiry.phone)}` : ''}${listing ? `<br>About: ${escapeHtml(listing.title)}` : ''}</p>
                <div style="white-space: pre-line; padding: 16px; background: #f3f7fd; border-radius: 12px;">${escapeHtml(enquiry.message)}</div>
            `,
        });
        if (error) throw error;
    } catch (error) {
        console.error('Enquiry email error:', JSON.stringify(error));
        return NextResponse.json({ error: "We couldn't send your message just now. Please try again later." }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
}
