'use client';

interface HeadingProps {
    title: string;
    subtitle?: string;
    center?: boolean;
    // 1 for the page's main title, 2 (default) inside modals and sections
    level?: 1 | 2;
}

const Heading: React.FC<HeadingProps> = ({ 
    title, subtitle, center, level = 2
}) => {
    const Tag = level === 1 ? 'h1' : 'h2';

    return (
        <div className={center ? 'text-center' : 'text-start'}>
            <Tag className="section-title text-3xl font-semibold leading-[1.08] md:text-4xl">
                {title}
            </Tag>
            <div className="mt-2 max-w-2xl text-sm text-slate-600 md:text-base">
                {subtitle}
            </div>
        </div>
    )
}

export default Heading;