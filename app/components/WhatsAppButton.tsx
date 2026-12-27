import { FaWhatsapp } from 'react-icons/fa';

// For questions only: bookings always go through the site
const WhatsAppButton: React.FC<{ href: string }> = ({ href }) => (
    <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-[0.95rem] font-bold text-ink transition hover:border-primary/40 hover:bg-band focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
    >
        <FaWhatsapp size={20} className="shrink-0 text-[#1da851]" aria-hidden="true" />
        Ask a question on WhatsApp
    </a>
);

export default WhatsAppButton;
