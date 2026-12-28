import Head from 'next/head';

// Vercel shows this file for addresses that match nothing, instead of
// app/not-found.tsx. It has to stand alone: no site layout or stylesheet here.
const NotFoundPage = () => (
    <main lang="en-GB" style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center', color: '#0d1b3a', fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}>
        <Head>
            <title>Page not found | Maidenhead Central</title>
        </Head>
        <div style={{ maxWidth: 440 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="Maidenhead Central" width={128} height={40} style={{ display: 'block', margin: '0 auto 32px' }} />
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, lineHeight: 1.15 }}>We can&apos;t find that page</h1>
            <p style={{ margin: '12px 0 28px', color: '#475569', lineHeight: 1.6 }}>
                The link may be old or mistyped. Our homes are all on the homepage.
            </p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ display: 'inline-block', padding: '14px 24px', borderRadius: 12, background: '#0047ab', color: '#fff', fontWeight: 700, textDecoration: 'none' }}>
                Return home
            </a>
        </div>
    </main>
);

export default NotFoundPage;
