import Image from 'next/image';
import Link from 'next/link';
import { Fragment } from 'react';

import getCurrentUser from '../actions/getCurrentUser';
import Container from '../components/Container';
import EmptyState from '../components/EmptyState';
import PageLoader from '../components/PageLoader';
import PageHeader from '../components/account/PageHeader';
import quickPage from '../components/quickPage';
import { ACCOUNT_NAV } from '../libs/accountNav';
import { Block, GUIDE } from './guide';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Help' };

const PAGES = new Map(ACCOUNT_NAV.map((item) => [item.label, item.href]));
const idOf = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, '-');

// **Bold** text, and links for the names of pages in the host menu
const Text: React.FC<{ children: string }> = ({ children }) => children.split('**').map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const href = PAGES.get(part);
    return href
        ? <Link key={i} href={href} className="font-semibold text-primary underline underline-offset-2">{part}</Link>
        : <strong key={i} className="font-semibold text-ink">{part}</strong>;
});

const GuideBlock: React.FC<{ block: Block }> = ({ block }) => {
    if (typeof block === 'string') return <p className="mt-3"><Text>{block}</Text></p>;
    if ('heading' in block) return <h3 className="mt-8 text-lg font-bold text-ink">{block.heading}</h3>;
    if ('steps' in block) {
        return (
            <ol className="mt-3 list-decimal space-y-1.5 pl-6">
                {block.steps.map((step) => <li key={step}><Text>{step}</Text></li>)}
            </ol>
        );
    }
    if ('pictures' in block) {
        return (
            <div className="my-5 flex flex-wrap items-start gap-6">
                {block.pictures.map(({ image, caption }) => {
                    const wide = image.width > image.height;
                    return (
                        <figure key={caption} className={`w-full ${wide && image.width > 1000 ? '' : 'sm:max-w-[300px]'}`}>
                            <Image src={image} alt="" sizes={image.width > 1000 ? '(max-width: 768px) 100vw, 680px' : '(max-width: 640px) 100vw, 300px'} className="h-auto w-full rounded-xl border border-line" />
                            <figcaption className="mt-2 text-sm text-slate-600">{caption}</figcaption>
                        </figure>
                    );
                })}
            </div>
        );
    }
    return (
        <table className="mt-4 w-full text-left">
            <thead className="border-b border-line text-sm text-slate-600">
                <tr>{block.columns.map((name) => <th key={name} scope="col" className="py-2 pr-4 font-semibold">{name}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
                {block.rows.map(([name, value]) => (
                    <tr key={name} className="align-top">
                        <th scope="row" className="w-2/5 py-2.5 pr-4 font-normal"><Text>{name}</Text></th>
                        <td className="py-2.5"><Text>{value}</Text></td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
};

// How to run bookings, for hosts only (#93)
const HelpPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser?.isAdmin) {
        return (
            <EmptyState
                title={currentUser ? 'Only hosts can see this guide' : 'Log in to see this page'}
                subtitle="This page is part of the hosting area."
                showLogin={!currentUser}
                compact={!!currentUser}
            />
        );
    }

    return (
        <Container>
            <PageHeader title="Help" subtitle="How to run bookings. The guests, prices and codes in the pictures are made up." />
            <div className="max-w-[680px] leading-relaxed text-slate-700">
                <nav aria-label="Topics">
                    <ul className="gap-x-8 sm:columns-2">
                        {GUIDE.map(({ title }) => (
                            <li key={title} className="break-inside-avoid border-b border-line">
                                <a href={`#${idOf(title)}`} className="flex min-h-[44px] items-center font-semibold text-primary hover:underline">{title}</a>
                            </li>
                        ))}
                    </ul>
                </nav>
                {GUIDE.map(({ title, blocks }) => (
                    <section key={title} id={idOf(title)} aria-labelledby={`${idOf(title)}-title`} className="scroll-mt-36 pt-10 lg:scroll-mt-20">
                        <h2 id={`${idOf(title)}-title`} className="text-2xl font-extrabold text-ink">{title}</h2>
                        {blocks.map((block, i) => <GuideBlock key={i} block={block} />)}
                    </section>
                ))}
            </div>
        </Container>
    );
};

export default quickPage(HelpPage, <PageLoader />);
