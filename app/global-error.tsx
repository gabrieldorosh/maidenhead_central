'use client';

import { useEffect } from "react";

import { reportErrorPage } from "./libs/reportFromBrowser";

// Shown when the whole layout fails, so it can't use the site's header,
// fonts or styles: everything it needs is inline.
export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
    useEffect(() => {
        reportErrorPage(error);
    }, [error]);

    const button = {
        minHeight: 48, padding: "0 22px", borderRadius: 12, fontWeight: 700, fontSize: 16,
        fontFamily: "inherit", cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center",
    } as const;

    return (
        <html lang="en">
            <body style={{ margin: 0, fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", color: "#0d1b3a", background: "#ffffff" }}>
                <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
                    <div style={{ maxWidth: 460 }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/images/logo.png" alt="Maidenhead Central" width={192} height={60} style={{ height: 60, width: "auto" }} />
                        <h1 style={{ fontSize: 32, lineHeight: 1.1, letterSpacing: "-0.02em", margin: "28px 0 10px" }}>Something went wrong</h1>
                        <p style={{ color: "#55607a", fontSize: 17, lineHeight: 1.55, margin: "0 0 26px" }}>
                            Sorry, the site didn&apos;t load properly. Try again, or go back to the homepage.
                        </p>
                        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                            <button type="button" onClick={reset} style={{ ...button, border: 0, background: "#0047ab", color: "#fff" }}>Try again</button>
                            {/* A full page load is deliberate: the app shell has crashed. */}
                            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                            <a href="/" style={{ ...button, border: "1px solid #e3e8f1", color: "#0d1b3a" }}>Return home</a>
                        </div>
                    </div>
                </main>
            </body>
        </html>
    );
}
