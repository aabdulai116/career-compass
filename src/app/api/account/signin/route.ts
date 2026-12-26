import { NextResponse } from "next/server";
import {
  WRONG,
  findByEmail,
  limitAttempt,
  normalizeEmail,
} from "@/server/credentials";
import { verifyPassword, wasteTime } from "@/server/password";
import { startSession } from "@/server/session-cookie";

export const runtime = "nodejs";

/**
 * Sign in with an email and a password.
 *
 * Every failure gives the same sentence. "No such account" and "wrong
 * password" are different facts, and telling them apart is how a list of
 * addresses becomes a list of members.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body: unknown = await request.json().catch(() => null);
  const fields = (body ?? {}) as { email?: unknown; password?: unknown };

  const email = normalizeEmail(fields.email);
  const password =
    typeof fields.password === "string" ? fields.password : null;

  if (email === null || password === null || password === "") {
    return NextResponse.json({ error: WRONG }, { status: 400 });
  }

  const limited = await limitAttempt(
    request,
    "signin",
    email,
    // Ten tries on one account in fifteen minutes is far past a typo and
    // far short of working through a password list.
    { limit: 10, windowMs: 15 * 60_000 },
    { limit: 50, windowMs: 15 * 60_000 },
  );
  if (limited !== null) return limited;

  const user = await findByEmail(email);

  if (user === null || user.passwordHash === null) {
    // Spend the same time as a real check, so the reply does not time
    // differently for an address that has an account.
    await wasteTime(password);
    return NextResponse.json({ error: WRONG }, { status: 401 });
  }

  let ok = false;
  try {
    ok = await verifyPassword(user.passwordHash, password);
  } catch {
    return NextResponse.json(
      {
        error:
          "This account's password could not be read. Use the sign-in link instead and set a new one.",
      },
      { status: 500 },
    );
  }

  if (!ok) {
    return NextResponse.json({ error: WRONG }, { status: 401 });
  }

  await startSession(user.id, request);
  return NextResponse.json({ ok: true });
}
