import ReactMarkdown, { type Components } from 'react-markdown';

// Property descriptions are written in Markdown by the host. Raw HTML is
// ignored and only simple formatting is allowed, so nothing can break the page.
const ALLOWED = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'h1', 'h2', 'h3', 'h4', 'br', 'blockquote', 'hr'];

const heading = ({ children }: { children?: React.ReactNode }) => (
    <h3 className="mt-5 text-lg font-bold text-ink first:mt-0">{children}</h3>
);

const components: Components = {
    p: ({ children }) => <p className="mt-3 first:mt-0">{children}</p>,
    ul: ({ children }) => <ul className="mt-3 list-disc space-y-1 pl-6">{children}</ul>,
    ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1 pl-6">{children}</ol>,
    a: ({ href, children }) => (
        <a href={href} className="font-semibold text-primary underline" rel="nofollow noopener noreferrer" target="_blank">{children}</a>
    ),
    blockquote: ({ children }) => <blockquote className="mt-3 border-l-4 border-line pl-4 italic">{children}</blockquote>,
    hr: () => <hr className="my-5 border-line" />,
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
};

const Markdown: React.FC<{ children: string; className?: string }> = ({ children, className }) => (
    <div className={className}>
        <ReactMarkdown skipHtml allowedElements={ALLOWED} unwrapDisallowed components={components}>
            {keepLineBreaks(children)}
        </ReactMarkdown>
    </div>
);

// Descriptions written before Markdown used plain line breaks; keep them as breaks
export function keepLineBreaks(text: string): string {
    return text.replace(/\r\n/g, '\n').replace(/([^\n])\n(?!\n)/g, '$1  \n');
}

export default Markdown;

/** Plain text for meta descriptions and previews */
export function stripMarkdown(text: string): string {
    return text
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
        .replace(/(\*\*|__|\*|_|`)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}
