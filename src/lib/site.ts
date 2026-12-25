/**
 * Where this app lives, resolved once.
 *
 * The layout had this inline for metadataBase, and robots.txt and the sitemap
 * need exactly the same answer - a sitemap that lists the wrong host is worse
 * than no sitemap, because a search engine will believe it. Three copies of a
 * fallback chain is how they end up disagreeing, so there is one.
 *
 * Vercel sets VERCEL_PROJECT_PRODUCTION_URL on every deployment, which is the
 * production host even when read from a preview build - which is what a
 * sitemap wants, since a preview should not be advertising itself.
 */
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3100");

/**
 * Google Search Console's ownership token, when one is set.
 *
 * Search Console will not accept a sitemap for a site you have not proved you
 * own, and on a vercel.app subdomain the file and meta-tag methods are the
 * only ones available - there is no DNS to add a record to, because the
 * domain belongs to Vercel. The meta tag is the one that survives a redeploy
 * without anybody remembering to copy a file.
 *
 * Kept out of the source because it is per-property, not per-codebase: a
 * fork or a preview deployment should not be claiming this site's identity.
 * Unset, the tag is simply absent, which is the correct state before anyone
 * has verified anything.
 */
export const googleSiteVerification =
  process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined;

/**
 * The pages worth indexing, with how often each actually changes.
 *
 * /account and /settings are left out on purpose: both are entirely about
 * one person's own data, there is nothing on them to find, and a search
 * result pointing at a sign-in form is a worse answer than no result.
 */
export const publicRoutes = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/start", changeFrequency: "monthly", priority: 0.9 },
  { path: "/dashboard", changeFrequency: "weekly", priority: 0.7 },
  { path: "/course", changeFrequency: "monthly", priority: 0.8 },
  { path: "/practice", changeFrequency: "monthly", priority: 0.8 },
  { path: "/internships", changeFrequency: "daily", priority: 0.9 },
  { path: "/opportunities", changeFrequency: "weekly", priority: 0.8 },
  { path: "/orderbook", changeFrequency: "monthly", priority: 0.6 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
] as const;
