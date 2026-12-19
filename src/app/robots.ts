import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/**
 * Served at /robots.txt.
 *
 * Without one, every crawler gets a 404 and falls back to "index everything",
 * which includes the two pages that are nothing but one person's own data and
 * the API routes, where a crawler following a link can only ever get a 401.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/account", "/settings"],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}
