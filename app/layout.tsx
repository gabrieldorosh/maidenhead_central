import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { Analytics } from "@vercel/analytics/react"

import "./globals.css";

import Navbar from "./components/navbar/Navbar";
import ClientOnly from "./components/ClientOnly";
import RegisterModal from "./components/modals/RegisterModal";
import LogInModal from "./components/modals/LogInModal";
import RentModal from "./components/modals/RentModal";
import SearchModal from "./components/modals/SearchModal";
import Container from "./components/Container";

import ToasterProvider from "./providers/ToasterProvider";
import getCurrentUser from "./actions/getCurrentUser";

export const dynamic = "force-dynamic";

const siteDescription = "Book thoughtfully managed homes in Maidenhead directly with Maidenhead Central.";

// Absolute base for link-preview URLs. NEXT_PUBLIC_SITE_URL wins (set it once
// there's a custom domain); Vercel previews fall back to their own URL.
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://maidenhead-central.vercel.app");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Maidenhead Central",
    template: "%s | Maidenhead Central",
  },
  description: siteDescription,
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

const bodyFont = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const displayFont = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const currentUser = await getCurrentUser();
  const currentYear = new Date().getFullYear();

  return (
    <html lang="en">
      <body className={`${bodyFont.variable} ${displayFont.variable} font-body min-h-screen antialiased flex flex-col`}>
        <ClientOnly>
          <ToasterProvider />
          <SearchModal />
          <RentModal />
          <LogInModal />
          <RegisterModal />
          <Navbar currentUser={currentUser} />
        </ClientOnly>
        <main className="site-shell flex flex-1 flex-col pt-16 md:pt-20">
          <div className="flex-1">
            {children}
          </div>

          <footer className="mt-16 border-t border-[#dfd4c1]/80 bg-[#f7f2e8]/70 py-8">
            <Container>
              <div className="flex flex-col gap-2 text-sm text-slate-600 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="font-display text-2xl leading-none text-slate-800">
                    Maidenhead Central
                  </p>
                  <p className="mt-1">Curated short-stay homes in Maidenhead, Berkshire.</p>
                </div>
                <p className="text-xs uppercase tracking-[0.14em] text-slate-500">
                  © {currentYear} Maidenhead Central
                </p>
              </div>
            </Container>
          </footer>

          <Analytics />
        </main>
      </body>
    </html>
  );
}
