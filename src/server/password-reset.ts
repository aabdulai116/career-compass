import { createHash, randomBytes } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { siteUrl } from "@/lib/site";

/**
 * Forgotten-password links.
 *
 * They live in the same verificationToken table as the sign-in links, under
 * an identifier that carries a prefix, so one kind of token can never be
 * redeemed as the other.
 */

const PREFIX = "reset:";

/** An hour. A reset link is used within a minute or not at all. */
export const RESET_MINUTES = 60;

const identifierFor = (email: string): string => `${PREFIX}${email}`;

/**
 * What is stored is a digest, not the token.
 *
 * The sign-in links keep their raw tokens because Auth.js owns that table,
 * but this one is ours, and a reset token in a leaked backup is a working
 * key to the account. A digest is not.
 */
const digest = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const createResetToken = async (
  email: string,
): Promise<string | null> => {
  const db = getDb();
  if (db === null) return null;

  const identifier = identifierFor(email);

  // One live link per address: asking again should invalidate the last one,
  // or every request a person makes while confused stays usable.
  await db
    .delete(schema.verificationTokens)
    .where(eq(schema.verificationTokens.identifier, identifier));

  const token = randomBytes(32).toString("hex");
  await db.insert(schema.verificationTokens).values({
    identifier,
    token: digest(token),
    expires: new Date(Date.now() + RESET_MINUTES * 60_000),
  });

  return token;
};

/**
 * Redeem a token, once.
 *
 * The row is deleted whether or not it had expired, so a link that arrives
 * late cannot be retried, and expired rows do not accumulate.
 */
export const consumeResetToken = async (
  email: string,
  token: string,
): Promise<boolean> => {
  const db = getDb();
  if (db === null) return false;

  const identifier = identifierFor(email);
  const hashed = digest(token);

  const rows = await db
    .select({ expires: schema.verificationTokens.expires })
    .from(schema.verificationTokens)
    .where(
      and(
        eq(schema.verificationTokens.identifier, identifier),
        eq(schema.verificationTokens.token, hashed),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (row === undefined) return false;

  await db
    .delete(schema.verificationTokens)
    .where(
      and(
        eq(schema.verificationTokens.identifier, identifier),
        eq(schema.verificationTokens.token, hashed),
      ),
    );

  return row.expires.getTime() > Date.now();
};

/** Sweep expired reset rows, since nothing else would. */
export const pruneResetTokens = async (): Promise<void> => {
  const db = getDb();
  if (db === null) return;
  await db
    .delete(schema.verificationTokens)
    .where(lt(schema.verificationTokens.expires, new Date()));
};

export const resetUrl = (email: string, token: string): string =>
  `${siteUrl}/account/reset?email=${encodeURIComponent(email)}&token=${token}`;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const resetEmail = {
  text: (url: string): string =>
    [
      "Set a new CareerCompass password",
      "",
      "Open this link to choose a new password:",
      "",
      url,
      "",
      `The link works once and expires in ${RESET_MINUTES} minutes.`,
      "If you did not ask for this, ignore this email - your password has not changed.",
    ].join("\n"),

  html: (url: string): string => {
    const safe = escapeHtml(url);
    return `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#faf8f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1c1917">
  <div style="max-width:440px;margin:0 auto;background:#fff;border:1px solid #e7e2db;border-radius:12px;padding:28px">
    <h1 style="margin:0 0 12px;font-size:18px">Set a new password</h1>
    <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#57534e">
      Open the link below to choose a new CareerCompass password.
    </p>
    <a href="${safe}" style="display:inline-block;background:#c2703d;color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:11px 20px;border-radius:8px">Choose a new password</a>
    <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#78716c">
      The link works once and expires in ${RESET_MINUTES} minutes. If you did
      not ask for this, ignore this email — your password has not changed.
    </p>
    <p style="margin:16px 0 0;font-size:11px;line-height:1.5;color:#a8a29e;word-break:break-all">
      If the button does not work, paste this into your browser:<br />${safe}
    </p>
  </div>
</body></html>`;
  },
};
