import type { MetadataRoute } from "next";
import { publicRoutes, siteUrl } from "@/lib/site";

/**
 * Served at /sitemap.xml.
 *
 * The app was already asking to be indexed - layout.tsx sets `robots: index,
 * follow` and a full set of OpenGraph tags - and then left a crawler to find
 * eleven pages by following links from the atlas, which is a client-rendered
 * graph. Several pages are reachable only from the nav. A sitemap is the
 * cheap half of being findable, and the half that was missing.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return publicRoutes.map((route) => ({
    url: new URL(route.path, siteUrl).toString(),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
