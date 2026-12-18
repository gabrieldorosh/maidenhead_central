'use client';

interface PageHeaderProps {
    title: string;
    subtitle?: string;
    actions?: React.ReactNode;
}

// Title row for pages in the account area
const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions }) => (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
            <h1 className="section-title text-3xl md:text-[2.25rem]">{title}</h1>
            {subtitle && <p className="mt-1 max-w-2xl text-slate-600">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
);

export default PageHeader;
