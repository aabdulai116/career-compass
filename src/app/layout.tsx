import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Fraunces, Inter_Tight, JetBrains_Mono } from "next/font/google";
import { googleSiteVerification, siteUrl } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import { Feedback } from "@/components/Feedback";
import { FirstRun } from "@/components/FirstRun";
import { Nav } from "@/components/Nav";
import { SessionBoundary } from "@/components/account/SessionBoundary";
import "./globals.css";

/**
 * Geist and Geist Mono were here, which is what create-next-app installs.
 * They are good faces and they are also the single most recognisable thing
 * about a Next.js project, which is the opposite of what a tool with its own
 * name wants.
 *
 * Fraunces carries the headings: a serif with real character, and the one
 * decision that stops this reading as another dashboard. Inter Tight sets
 * body text a little narrower than Inter, which suits a UI this dense.
 */
const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
  axes: ["SOFT", "WONK", "opsz"],
});

const body = Inter_Tight({
  variable: "--font-body",
  subsets: ["latin"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-mono-code",
  subsets: ["latin"],
  display: "swap",
});

/**
 * The site is linked into group chats and shared with first-years, so the
 * preview card matters: a bare URL with no title or image reads as something
 * you should not click, let alone sign in to.
 *
 * metadataBase is what turns the generated OG image into the absolute URL
 * that scrapers require. siteUrl itself lives in lib/site.ts, because
 * robots.txt and the sitemap have to agree with it.
 */

const description =
  "A skill map, a 100 Days of Code tracker, the NeetCode 150 with Python in the browser, and an internship board filtered for students working on CPT. Free, and works without an account.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "CareerCompass",
    template: "%s · CareerCompass",
  },
  description,
  applicationName: "CareerCompass",
  // Findable now, rather than hidden: the point of the intake and the course
  // tracker is that other students reach them.
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "CareerCompass",
    title: "Get technically ready for internship recruiting",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Get technically ready for internship recruiting",
    description,
  },
  // Absent until the token is set, rather than an empty tag claiming nothing.
  verification: googleSiteVerification
    ? { google: googleSiteVerification }
    : undefined,
};

/**
 * themeColor is per scheme now that there are three themes: one fixed dark
 * value painted the browser chrome dark behind a light page.
 *
 * colorScheme says which schemes the page actually supports, and it was left
 * at "dark" when the themes landed - which told the browser to render form
 * controls, scrollbars and the like dark even while the light theme was on.
 * "light dark" is what is true.
 */
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f5" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1917" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning because the inline script below sets
    // data-theme before React runs, so the server's html element and the
    // client's legitimately differ on that one attribute.
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        {/*
          Before the body paints, so the stored theme is the first thing
          drawn rather than a flash of the wrong one. It has to be inline
          and blocking for that to be true; see lib/theme.ts.
        */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body
        className={`${display.variable} ${body.variable} ${mono.variable} flex h-full flex-col antialiased`}
      >
        <SessionBoundary>
          <Nav />
          <FirstRun />
          <main className="min-h-0 flex-1">{children}</main>
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-2">
            <Feedback />
            <Link
              href="/privacy"
              className="text-[11px] text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              What gets stored
            </Link>
          </footer>
        </SessionBoundary>
      </body>
    </html>
  );
}
