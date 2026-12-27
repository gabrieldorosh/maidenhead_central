// The WhatsApp button for guests' questions. The number is read from
// WHATSAPP_NUMBER on the server and is never written in this public repo.
// With no number (or one that can't be right) the button doesn't show.

// WhatsApp links need the full international number, digits only
export function whatsappNumber(raw: string | undefined = process.env.WHATSAPP_NUMBER): string | null {
    const digits = (raw ?? '')
        .replace(/\(0\)/g, '')
        .replace(/\D/g, '')
        .replace(/^00/, '')
        .replace(/^0/, '44'); // a UK number as it's usually written
    return /^[1-9]\d{9,14}$/.test(digits) ? digits : null;
}

export function whatsappLink(homeTitle?: string | null, raw?: string): string | null {
    const number = whatsappNumber(raw);
    if (!number) return null;
    const text = homeTitle
        ? `Hi, I have a question about ${homeTitle}`
        : 'Hi, I have a question about staying with you';
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
