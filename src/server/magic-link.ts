import { createTransport } from "nodemailer";
import { getDb } from "@/db";
import { rateLimitShared } from "@/server/rate-limit";

/**
 * The sign-in email.
 *
 * Auth.js ships a default template, but it renders the app's name as the
 * host of whatever URL it was given and says nothing about what the link
 * does. This one is written for someone who has not seen the site before,
 * which is the whole point of the email route existing.
 */

/** Auth.js's own default, repeated here so the email can state it. */
const LINK_HOURS = 24;

interface Params {
  identifier: string;
  url: string;
  /**
   * Auth.js types `server` as optional, because its config allows a plain
   * connection string. We always pass an object, so this narrows it back
   * rather than making every caller check.
   */
  provider: { server?: unknown; from?: string };
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const text = (url: string): string =>
  [
    "Sign in to CareerCompass",
    "",
    "Open this link and you are signed in. No password needed.",
    "",
    url,
    "",
    `The link works once and expires in ${LINK_HOURS} hours.`,
    "If you did not ask to sign in, ignore this email - nothing happens until the link is opened.",
  ].join("\n");

const html = (url: string): string => {
  const safe = escapeHtml(url);
  return `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e7e2db;border-radius:12px;padding:28px">
    <h1 style="margin:0 0 12px;font-size:18px">Sign in to CareerCompass</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#57534e">
      Open the link below and you are signed in. There is no password to enter.
    </p>
    <a href="${safe}" style="display:inline-block;background:#c2703d;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:8px">Sign in</a>
    <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#78716c">
      The link works once and expires in ${LINK_HOURS} hours. If you did not ask
      to sign in, ignore this email — nothing happens until the link is opened.
    </p>
    <p style="margin:16px 0 0;font-size:11px;line-height:1.5;color:#a8a29e;word-break:break-all">
      If the button does not work, paste this into your browser:<br />${safe}
    </p>
  </div>
</body></html>`;
};

/**
 * Send the link, but not without a limit.
 *
 * Auth.js will happily send on every POST, and this endpoint takes an
 * arbitrary address from an unauthenticated stranger: without a limit, one
 * script can use the app to mail somebody else hundreds of times, and the
 * account that gets suspended for it is the sender's own. Five an hour per
 * address is far above anyone signing in and far below anything worth doing
 * to a victim.
 */
export const sendMagicLink = async ({
  identifier,
  url,
  provider,
}: Params): Promise<void> => {
  const db = getDb();
  if (db !== null) {
    const limit = await rateLimitShared(
      db,
      `magic-link:${identifier.toLowerCase()}`,
      { limit: 5, windowMs: 60 * 60_000 },
    );
    if (!limit.ok) {
      // Auth.js turns a throw into its EmailSignInError, which the sign-in
      // form reports as a failure to send rather than claiming success.
      throw new Error("Too many sign-in emails for this address.");
    }
  }

  if (provider.server === undefined) {
    throw new Error("No mail server is configured.");
  }
  const transport = createTransport(provider.server as never);
  const result = await transport.sendMail({
    to: identifier,
    from: provider.from,
    subject: "Sign in to CareerCompass",
    text: text(url),
    html: html(url),
  });

  // SMTP can accept the message and still refuse the recipient. Auth.js
  // would otherwise report a send that never arrives as a success, and the
  // person would sit waiting for an email nobody posted.
  if (result.rejected.length > 0) {
    throw new Error(`The mail server rejected ${result.rejected.join(", ")}.`);
  }
};

export const magicLinkEmail = { text, html, LINK_HOURS };
