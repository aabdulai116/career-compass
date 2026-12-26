import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { checkPassword } from "@/lib/password-rules";
import { findByEmail, limitAttempt, normalizeEmail } from "@/server/credentials";
import { mailConfigured, sendMail } from "@/server/mailer";
import { hashPassword } from "@/server/password";
import {
  consumeResetToken,
  createResetToken,
  pruneResetTokens,
  resetEmail,
  resetUrl,
} from "@/server/password-reset";
import { endOtherSessions, startSession } from "@/server/session-cookie";

export const runtime = "nodejs";

/**
 * Ask for a reset link.
 *
 * Always the same answer, whether or not the address has an account. This is
 * the one form on the site that anyone can point at any address, so it must
 * not report back what it found.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!mailConfigured()) {
    return NextResponse.json(
      { error: "This site cannot send email, so passwords cannot be reset." },
      { status: 503 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const email = normalizeEmail((body as { email?: unknown })?.email);
  if (email === null) {
    return NextResponse.json(
      { error: "That does not look like an email address." },
      { status: 400 },
    );
  }

  const limited = await limitAttempt(
    request,
    "reset",
    email,
    { limit: 5, windowMs: 60 * 60_000 },
    { limit: 15, windowMs: 60 * 60_000 },
  );
  if (limited !== null) return limited;

  const user = await findByEmail(email);
  if (user !== null) {
    const token = await createResetToken(email);
    if (token !== null) {
      try {
        const url = resetUrl(email, token);
        await sendMail({
          to: email,
          subject: "Set a new CareerCompass password",
          text: resetEmail.text(url),
          html: resetEmail.html(url),
        });
      } catch (error) {
        // Logged, not reported: saying "we could not send to that address"
        // would answer the question this route exists to not answer.
        console.error("reset: send failed", error);
      }
    }
  }

  // Nothing else sweeps this table, and a reset is rare enough to carry it.
  await pruneResetTokens();

  return NextResponse.json({ ok: true });
}

/**
 * Redeem a reset link and set the new password.
 *
 * Every other session ends here. Someone resetting a password may be doing
 * it because another person knows the old one, and leaving those sessions
 * alive would make the reset decorative.
 */
export async function PUT(request: Request): Promise<NextResponse> {
  const db = getDb();
  if (db === null) {
    return NextResponse.json(
      { error: "No database is configured." },
      { status: 503 },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const fields = (body ?? {}) as {
    email?: unknown;
    token?: unknown;
    password?: unknown;
  };

  const email = normalizeEmail(fields.email);
  const token = typeof fields.token === "string" ? fields.token : null;
  const password =
    typeof fields.password === "string" ? fields.password : "";

  if (email === null || token === null || token === "") {
    return NextResponse.json(
      { error: "That link is not valid. Ask for a new one." },
      { status: 400 },
    );
  }

  const limited = await limitAttempt(
    request,
    "reset-confirm",
    email,
    { limit: 10, windowMs: 60 * 60_000 },
    { limit: 30, windowMs: 60 * 60_000 },
  );
  if (limited !== null) return limited;

  const problems = checkPassword(password, email);
  if (problems.length > 0) {
    return NextResponse.json(
      { error: problems.map((problem) => problem.message).join(" ") },
      { status: 400 },
    );
  }

  // The password is checked before the token is spent, so a link is not
  // burned by a password that was going to be rejected anyway.
  const user = await findByEmail(email);
  if (user === null) {
    return NextResponse.json(
      { error: "That link is not valid. Ask for a new one." },
      { status: 400 },
    );
  }

  const valid = await consumeResetToken(email, token);
  if (!valid) {
    return NextResponse.json(
      { error: "That link has expired or has already been used." },
      { status: 400 },
    );
  }

  const passwordHash = await hashPassword(password);
  await db
    .update(schema.users)
    .set({ passwordHash })
    .where(eq(schema.users.id, user.id));

  await endOtherSessions(user.id, null);
  await startSession(user.id, request);

  return NextResponse.json({ ok: true });
}
