import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { normalizeDisplayName } from "@/lib/profile";
import { checkPassword } from "@/lib/password-rules";
import { findByEmail, limitAttempt, normalizeEmail } from "@/server/credentials";
import { hashPassword } from "@/server/password";
import { startSession } from "@/server/session-cookie";

export const runtime = "nodejs";

/**
 * Create an account with an email and a password.
 *
 * Unlike the sign-in route, this one does say when an address is taken.
 * Hiding it would mean a form that reports success and sends nothing, which
 * strands anyone who simply forgot they had signed up with Google - a far
 * more common person than the attacker enumerating addresses, who can learn
 * the same thing from any site's sign-up form anyway. Anyone who would
 * rather not announce an address has the sign-in link, which reveals
 * nothing.
 */
export async function POST(request: Request): Promise<NextResponse> {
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
    password?: unknown;
    name?: unknown;
  };

  const email = normalizeEmail(fields.email);
  if (email === null) {
    return NextResponse.json(
      { error: "That does not look like an email address." },
      { status: 400 },
    );
  }

  const limited = await limitAttempt(
    request,
    "signup",
    email,
    { limit: 5, windowMs: 60 * 60_000 },
    { limit: 10, windowMs: 60 * 60_000 },
  );
  if (limited !== null) return limited;

  const password =
    typeof fields.password === "string" ? fields.password : "";
  const problems = checkPassword(password, email);
  if (problems.length > 0) {
    return NextResponse.json(
      { error: problems.map((problem) => problem.message).join(" ") },
      { status: 400 },
    );
  }

  const existing = await findByEmail(email);
  if (existing !== null) {
    return NextResponse.json(
      {
        error:
          "An account with that email already exists. Sign in instead, or use the sign-in link if you have forgotten how you signed up.",
      },
      { status: 409 },
    );
  }

  const name = normalizeDisplayName(fields.name);
  const passwordHash = await hashPassword(password);

  let created;
  try {
    const rows = await db
      .insert(schema.users)
      .values({ email, name, passwordHash })
      .returning({ id: schema.users.id });
    created = rows[0];
  } catch (error) {
    // Two sign-ups for one address at the same moment: the unique index is
    // what actually decides, not the check above.
    console.error("signup: insert failed", error);
    return NextResponse.json(
      { error: "The account could not be created. Try again." },
      { status: 500 },
    );
  }

  if (created === undefined) {
    return NextResponse.json(
      { error: "The account could not be created. Try again." },
      { status: 500 },
    );
  }

  await startSession(created.id, request);
  return NextResponse.json({ ok: true });
}
