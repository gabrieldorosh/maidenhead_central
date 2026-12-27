import prisma from './prismadb';
import { SITE_SETTINGS_KEY } from './notificationEmails.server';
import { NO_WHATSAPP, WhatsAppSettings } from './whatsapp';

export async function getWhatsAppSettings(): Promise<WhatsAppSettings> {
    const saved = await prisma.siteSettings.findUnique({
        where: { key: SITE_SETTINGS_KEY },
        select: { whatsappNumber: true, whatsappHomes: true },
    });
    return saved ? { number: saved.whatsappNumber, homes: saved.whatsappHomes } : NO_WHATSAPP;
}

// For guest pages: a problem reading the setting only hides the button
export async function getPublicWhatsAppSettings(): Promise<WhatsAppSettings> {
    try {
        return await getWhatsAppSettings();
    } catch (error) {
        console.error('Could not load the WhatsApp settings', error);
        return NO_WHATSAPP;
    }
}
