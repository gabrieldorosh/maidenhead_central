'use client';

interface HeadingProps {
    title: string;
    subtitle?: string;
    center?: boolean;
}

const Heading: React.FC<HeadingProps> = ({ 
    title, subtitle, center 
}) => {
    return (
        <div className={center ? 'text-center' : 'text-start'}>
            <header className="section-title text-3xl font-semibold leading-[1.08] md:text-4xl">
                {title}
            </header>
            <div className="mt-2 max-w-2xl text-sm text-slate-600 md:text-base">
                {subtitle}
            </div>
        </div>
    )
}

export default Heading;