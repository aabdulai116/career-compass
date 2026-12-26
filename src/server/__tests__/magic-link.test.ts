import { describe, expect, it } from "vitest";
import { magicLinkEmail } from "@/server/magic-link";

const URL_WITH_TOKEN =
  "https://careercompass-app.vercel.app/api/auth/callback/nodemailer?token=abc&email=a%40b.com";

describe("the sign-in email", () => {
  it("carries the link in both the text and the HTML part", () => {
    expect(magicLinkEmail.text(URL_WITH_TOKEN)).toContain(URL_WITH_TOKEN);
    // In markup the query separator is an entity, which is what makes it a
    // valid href rather than a URL with a stray character in it.
    expect(magicLinkEmail.html(URL_WITH_TOKEN)).toContain(
      URL_WITH_TOKEN.replace(/&/g, "&amp;"),
    );
  });

  it("says how long the link lasts, from one constant", () => {
    const hours = String(magicLinkEmail.LINK_HOURS);
    expect(magicLinkEmail.text(URL_WITH_TOKEN)).toContain(hours);
    expect(magicLinkEmail.html(URL_WITH_TOKEN)).toContain(hours);
  });

  it("tells someone who did not ask that they can ignore it", () => {
    // Phishing is the obvious abuse of a link that signs you in, so the
    // email has to say that nothing happens unless it is opened.
    expect(magicLinkEmail.text(URL_WITH_TOKEN).toLowerCase()).toContain(
      "ignore this email",
    );
    expect(magicLinkEmail.html(URL_WITH_TOKEN).toLowerCase()).toContain(
      "ignore this email",
    );
  });

  it("escapes the URL it drops into the markup", () => {
    // The callback URL is built from an address the sender typed, so it is
    // not trusted markup even though Auth.js encodes it.
    const nasty = 'https://example.com/?x="><script>alert(1)</script>';
    const html = magicLinkEmail.html(nasty);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot;");
  });

  it("keeps the HTML a single document with the button in it", () => {
    const html = magicLinkEmail.html(URL_WITH_TOKEN);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain(">Sign in</a>");
  });
});
