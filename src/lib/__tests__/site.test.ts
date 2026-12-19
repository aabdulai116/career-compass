import { describe, expect, it } from "vitest";
import { publicRoutes, siteUrl } from "@/lib/site";

describe("the public route list", () => {
  it("leaves out the pages that are only one person's own data", () => {
    const paths = publicRoutes.map((r) => r.path);
    expect(paths).not.toContain("/account");
    expect(paths).not.toContain("/settings");
  });

  it("has no duplicates, which would be duplicate sitemap entries", () => {
    const paths = publicRoutes.map((r) => r.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("starts every path at the root, so the URL joins cleanly", () => {
    for (const route of publicRoutes) {
      expect(route.path.startsWith("/")).toBe(true);
      expect(new URL(route.path, siteUrl).toString()).toContain(siteUrl);
    }
  });

  it("keeps priorities inside the range a sitemap allows", () => {
    for (const route of publicRoutes) {
      expect(route.priority).toBeGreaterThan(0);
      expect(route.priority).toBeLessThanOrEqual(1);
    }
  });

  it("gives the home page the highest priority", () => {
    const home = publicRoutes.find((r) => r.path === "/");
    expect(home?.priority).toBe(Math.max(...publicRoutes.map((r) => r.priority)));
  });

  it("resolves to an absolute URL", () => {
    expect(() => new URL(siteUrl)).not.toThrow();
    expect(siteUrl.endsWith("/")).toBe(false);
  });
});
