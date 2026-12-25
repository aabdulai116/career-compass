import type { NextConfig } from "next";

const PYODIDE_CDN = "https://cdn.jsdelivr.net";

/**
 * The content policy, which used to be `frame-ancestors 'none'` and nothing
 * else with a note saying the rest was a separate job. This is that job.
 *
 * Every directive is now set rather than left to default-src, and the two
 * things that made it awkward are handled explicitly:
 *
 * script-src  'wasm-unsafe-eval' is required by both WebAssembly modules, the
 *             C++ order book and Pyodide. It is the narrow permission that
 *             exists so wasm does not have to ask for 'unsafe-eval', which
 *             would also hand an attacker eval().
 *
 * connect-src Pyodide fetches the interpreter, the stdlib and its wasm from
 *             jsdelivr after the module itself loads. Without this the runner
 *             gets as far as "Starting CPython" and stops - the precise
 *             half-broken state that made this worth doing carefully.
 *
 * worker-src  the Python runner is a module worker at /python/worker.js.
 *
 * What this does NOT do, stated rather than implied: script-src carries
 * 'unsafe-inline', so an injected inline script would still run. Closing that
 * means a per-request nonce, and a nonce needs a request - every page here is
 * statically prerendered at build time, so there is no response to stamp one
 * onto. A nonce with 'strict-dynamic' was tried first and blocked every
 * script on the page, because strict-dynamic ignores 'self' and Next had
 * stamped no nonces to trust. Making all eleven pages dynamic to buy a nonce
 * is a worse trade than this gap for a project of this size.
 *
 * It is still worth having. 'self' means a script fetched from an attacker's
 * origin does not load, which is how most injected payloads arrive; object-src
 * 'none' kills plugin-based execution; base-uri stops a <base> tag rewriting
 * every relative script URL; form-action stops a form being pointed at
 * someone else's server; and connect-src means exfiltration has nowhere to go.
 *
 * Vercel already adds HSTS. X-Frame-Options duplicates frame-ancestors for
 * anything that does not read CSP, and the last two close the usual
 * MIME-sniffing and referrer leaks.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${PYODIDE_CDN}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${PYODIDE_CDN}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
];

/**
 * The project answers on two production hosts, because Vercel assigned one
 * and a second was added later. Both served the same pages with no redirect,
 * which is one site at two addresses: a search engine has to guess which is
 * real, and the links already handed out pointed at the one the app's own
 * canonical tags and sitemap disavow.
 *
 * So the assigned host now redirects to the chosen one. CANONICAL_HOST is
 * taken from the same place lib/site.ts takes siteUrl - Vercel's own
 * VERCEL_PROJECT_PRODUCTION_URL - so the two can never drift apart, and the
 * rule disappears by itself on any deployment where that is the only host.
 *
 * 308 rather than 302: this is a permanent move, and 308 is the redirect that
 * keeps the method and body, so a POST is not silently turned into a GET.
 */
const CANONICAL_HOST = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const LEGACY_HOST = "career-compass-psi-one.vercel.app";

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    if (!CANONICAL_HOST || CANONICAL_HOST === LEGACY_HOST) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: LEGACY_HOST }],
        destination: `https://${CANONICAL_HOST}/:path*`,
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
