import { FaWhatsapp } from 'react-icons/fa';

// For questions only: bookings always go through the site
const WhatsAppLink: React.FC<{ href: string }> = ({ href }) => (
    <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="-my-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
    >
        <FaWhatsapp size={18} className="shrink-0 text-[#1da851]" aria-hidden="true" />
        Ask a question on WhatsApp
    </a>
);

export default WhatsAppLink;
