import { describe, expect, it } from "vitest";
import { RESET_MINUTES, resetEmail, resetUrl } from "@/server/password-reset";

describe("reset link", () => {
  it("carries the address and the token, both escaped for a URL", () => {
    const url = resetUrl("a+b@example.com", "deadbeef");
    expect(url).toContain("email=a%2Bb%40example.com");
    expect(url).toContain("token=deadbeef");
    expect(url).toContain("/account/reset?");
  });

  it("puts the link in both parts of the email", () => {
    const url = resetUrl("someone@example.com", "token123");
    expect(resetEmail.text(url)).toContain(url);
    // The HTML escapes & as &amp;, so the raw string is not expected here.
    expect(resetEmail.html(url)).toContain(
      url.replace(/&/g, "&amp;"),
    );
  });

  it("escapes a token that would otherwise close the href", () => {
    const html = resetEmail.html(resetUrl("a@b.co", '"><script>x</script>'));
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("tells the reader how long the link lasts, in both parts", () => {
    const url = resetUrl("a@b.co", "t");
    expect(resetEmail.text(url)).toContain(String(RESET_MINUTES));
    expect(resetEmail.html(url)).toContain(String(RESET_MINUTES));
  });

  it("says plainly that ignoring it changes nothing", () => {
    const text = resetEmail.text(resetUrl("a@b.co", "t"));
    expect(text.toLowerCase()).toContain("your password has not changed");
  });
});
