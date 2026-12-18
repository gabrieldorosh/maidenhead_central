import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import Container from '@/app/components/Container';
import { isDemoMode } from '@/app/libs/demo';
import prisma from '@/app/libs/prismadb';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Demo inbox', robots: { index: false, follow: false } };

const formatTime = (date: Date) =>
    date.toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Links in an email open in a new tab
const withNewTabLinks = (html: string) => `<base target="_blank">${html}`;

// Every email the demo site would have sent (#88). Only exists on the demo.
export default async function DemoInboxPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
    if (!isDemoMode()) notFound();

    const { id } = await searchParams;
    const emails = await prisma.demoEmail.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: { id: true, to: true, subject: true, createdAt: true },
    });
    const selectedId = id && /^[a-f0-9]{24}$/.test(id) ? id : emails[0]?.id;
    const selected = selectedId ? await prisma.demoEmail.findUnique({ where: { id: selectedId } }) : null;

    return (
        <Container>
            <div className="py-8">
                <h1 className="text-2xl font-extrabold text-ink">Demo inbox</h1>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                    Emails the demo would have sent to guests, hosts and cleaners. None of them left the site.
                    Anyone trying the demo can see this page, so don&apos;t enter real names, emails or phone numbers.
                </p>

                {emails.length === 0 ? (
                    <p className="mt-8 rounded-xl border border-line bg-band p-6 text-sm text-slate-600">
                        No emails yet. Request a booking, or sign in as the host and accept one, and the emails show up here.
                    </p>
                ) : (
                    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
                        <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
                            {emails.map((email) => (
                                <li key={email.id}>
                                    <Link
                                        href={`/demo/emails?id=${email.id}`}
                                        prefetch={false}
                                        aria-current={email.id === selected?.id ? 'true' : undefined}
                                        className={`block px-4 py-3 text-sm hover:bg-band ${email.id === selected?.id ? 'bg-band' : ''}`}
                                    >
                                        <span className="block font-semibold text-ink">{email.subject || '(no subject)'}</span>
                                        <span className="block truncate text-slate-600">To {email.to.join(', ')}</span>
                                        <span className="block text-xs text-slate-500">{formatTime(email.createdAt)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>

                        {selected && (
                            <article className="overflow-hidden rounded-xl border border-line">
                                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-b border-line bg-band px-4 py-3 text-sm">
                                    <dt className="font-semibold">Subject</dt><dd>{selected.subject}</dd>
                                    <dt className="font-semibold">From</dt><dd>{selected.from}</dd>
                                    <dt className="font-semibold">To</dt><dd>{selected.to.join(', ')}</dd>
                                    {selected.cc.length > 0 && (<><dt className="font-semibold">Cc</dt><dd>{selected.cc.join(', ')}</dd></>)}
                                    {selected.bcc.length > 0 && (<><dt className="font-semibold">Bcc</dt><dd>{selected.bcc.join(', ')}</dd></>)}
                                    {selected.replyTo.length > 0 && (<><dt className="font-semibold">Reply to</dt><dd>{selected.replyTo.join(', ')}</dd></>)}
                                    <dt className="font-semibold">Sent</dt><dd>{formatTime(selected.createdAt)}</dd>
                                </dl>
                                {selected.html ? (
                                    <iframe
                                        title={selected.subject}
                                        srcDoc={withNewTabLinks(selected.html)}
                                        sandbox="allow-popups allow-popups-to-escape-sandbox"
                                        className="h-[70vh] w-full bg-white"
                                    />
                                ) : (
                                    <pre className="whitespace-pre-wrap p-4 text-sm">{selected.text}</pre>
                                )}
                            </article>
                        )}
                    </div>
                )}
            </div>
        </Container>
    );
}
