import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Link from "next/link";
import { PiInstagramLogo } from "react-icons/pi";
import SiteAnalytics from "./components/SiteAnalytics";

import "./globals.css";

import Navbar from "./components/navbar/Navbar";
import ClientOnly from "./components/ClientOnly";
import SiteModals from "./components/modals/SiteModals";
import Container from "./components/Container";
import AccountFrame from "./components/account/AccountFrame";
import DemoBanner from "./components/demo/DemoBanner";
import { isDemoMode } from "./libs/demo";

import ToasterProvider from "./providers/ToasterProvider";
import getCurrentUser from "./actions/getCurrentUser";
import getPendingRequestCount from "./actions/getPendingRequestCount";
import { accountNavFor } from "./libs/accountNav";

export const dynamic = "force-dynamic";

const siteDescription = "Our family's homes around Maidenhead, for work trips, family visits and weekends away. Send a request and we'll get back to you.";

// Absolute base for link-preview URLs. NEXT_PUBLIC_SITE_URL wins (set it once
// there's a custom domain); Vercel previews fall back to their own URL.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://maidenhead-central.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Short stays in Maidenhead, Berkshire | Maidenhead Central",
    template: "%s | Maidenhead Central",
  },
  description: siteDescription,
  // The demo copy (#88) stays out of search results
  ...(isDemoMode() ? { robots: { index: false, follow: false } } : {}),
  openGraph: {
    title: "Maidenhead Central",
    description: siteDescription,
    siteName: "Maidenhead Central",
    locale: "en_GB",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maidenhead Central",
    description: siteDescription,
  },
};

// One family for headings and text (direction D of the UI review)
const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-body",
});

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentUser();
  const pendingCount = await getPendingRequestCount(currentUser);
  const accountLinks = accountNavFor(currentUser);
  const currentYear = new Date().getFullYear();

  return (
    <html lang="en">
      <body className={`${bodyFont.variable} font-body min-h-screen antialiased flex flex-col`}>
        {/* First in the page, so it is the first Tab stop */}
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:!fixed focus:left-4 focus:top-3 focus:z-40 focus:!rounded-xl focus:bg-white focus:!px-5 focus:!py-3 focus:font-bold focus:text-primary focus:shadow-lg"
        >
          Skip to content
        </a>
        <ClientOnly>
          <ToasterProvider />
          <SiteModals isAdmin={Boolean(currentUser?.isAdmin)} />
        </ClientOnly>
        <Navbar currentUser={currentUser} pendingCount={pendingCount} />
        <main className="site-shell flex flex-1 flex-col pt-[69px]">
          <DemoBanner isAdmin={Boolean(currentUser?.isAdmin)} signedInEmail={currentUser?.email} />
          <div id="content" tabIndex={-1} className="flex-1 scroll-mt-20 outline-none">
            <AccountFrame currentUser={currentUser} pendingCount={pendingCount}>
              {children}
            </AccountFrame>
          </div>

          <footer className="mt-10 border-t border-line bg-band py-10">
            <Container>
              <div className="grid gap-8 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-base font-bold text-ink">Maidenhead Central</p>
                  <p className="mt-1 max-w-xs">Family-run short stays in Maidenhead, Berkshire. Book direct with us.</p>
                  <a
                    href="https://www.instagram.com/maidenheadcentral"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 hover:text-primary"
                  >
                    <PiInstagramLogo aria-hidden size={18} />
                    Instagram
                  </a>
                </div>
                <div>
                  <p className="font-bold text-ink">Guests</p>
                  <ul className="mt-2 space-y-1.5">
                    <li><Link className="hover:text-primary" href="/about">About us</Link></li>
                    <li><Link className="hover:text-primary" href="/#how-booking-works">How booking works</Link></li>
                    <li><Link className="hover:text-primary" href="/faq">FAQs</Link></li>
                    <li><Link className="hover:text-primary" href="/check-in">Check-in help</Link></li>
                    <li><Link className="hover:text-primary" href="/contact">Contact us</Link></li>
                  </ul>
                </div>
                {/* Hosts have these pages in their own menu */}
                {!currentUser?.isAdmin && accountLinks.length > 0 && (
                  <div>
                    <p className="font-bold text-ink">Your account</p>
                    <ul className="mt-2 space-y-1.5">
                      {accountLinks.map((item) => (
                        <li key={item.href}><Link className="hover:text-primary" prefetch={false} href={item.href}>{item.label}</Link></li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <p className="font-bold text-ink">Legal</p>
                  <ul className="mt-2 space-y-1.5">
                    <li><Link className="hover:text-primary" href="/privacy">Privacy policy</Link></li>
                    <li><Link className="hover:text-primary" href="/terms">Booking terms</Link></li>
                  </ul>
                  <p className="mt-4 text-xs text-slate-600">© {currentYear} Maidenhead Central</p>
                </div>
              </div>
            </Container>
          </footer>

          <SiteAnalytics isTeam={!!currentUser?.isAdmin || !!currentUser?.isCleaner} />
        </main>
      </body>
    </html>
  );
}
