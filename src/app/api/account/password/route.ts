import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb, schema } from "@/db";
import { checkPassword } from "@/lib/password-rules";
import { clientAddress } from "@/server/credentials";
import { hashPassword, verifyPassword } from "@/server/password";
import { rateLimitShared } from "@/server/rate-limit";
import {
  currentSessionToken,
  endOtherSessions,
} from "@/server/session-cookie";

export const runtime = "nodejs";

/**
 * Set a password, or change one, while signed in.
 *
 * This is how somebody who signed up with Google adds a password without
 * ever being locked out: they are already proven to be themselves by the
 * session they are using.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const db = getDb();
  if (db === null) {
    return NextResponse.json(
      { error: "No database is configured." },
      { status: 503 },
    );
  }

  const limit = await rateLimitShared(
    db,
    `password-change:${userId}:${clientAddress(request)}`,
    { limit: 10, windowMs: 60 * 60_000 },
  );
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const fields = (body ?? {}) as {
    current?: unknown;
    password?: unknown;
  };
  const password =
    typeof fields.password === "string" ? fields.password : "";
  const current = typeof fields.current === "string" ? fields.current : null;

  const rows = await db
    .select({
      email: schema.users.email,
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  const user = rows[0];
  if (user === undefined) {
    return NextResponse.json({ error: "No such account." }, { status: 404 });
  }

  const problems = checkPassword(password, user.email ?? undefined);
  if (problems.length > 0) {
    return NextResponse.json(
      { error: problems.map((problem) => problem.message).join(" ") },
      { status: 400 },
    );
  }

  /**
   * Changing an existing password needs the old one. The session alone is
   * not enough: a borrowed laptop with a signed-in tab should not be a way
   * to take the account over, and requiring the old password is what stops
   * that from being a one-click operation.
   */
  if (user.passwordHash !== null) {
    if (current === null || current === "") {
      return NextResponse.json(
        { error: "Enter your current password." },
        { status: 400 },
      );
    }
    let ok = false;
    try {
      ok = await verifyPassword(user.passwordHash, current);
    } catch {
      ok = false;
    }
    if (!ok) {
      return NextResponse.json(
        { error: "That is not your current password." },
        { status: 403 },
      );
    }
  }

  const passwordHash = await hashPassword(password);
  await db
    .update(schema.users)
    .set({ passwordHash })
    .where(eq(schema.users.id, userId));

  // Everywhere but here: a password change should end whatever sessions the
  // person was changing it because of.
  await endOtherSessions(userId, await currentSessionToken(request));

  return NextResponse.json({ ok: true, hadPassword: user.passwordHash !== null });
}

/** Whether this account has a password, so the profile can word its form. */
export async function GET(): Promise<NextResponse> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const db = getDb();
  if (db === null) {
    return NextResponse.json(
      { error: "No database is configured." },
      { status: 503 },
    );
  }

  const rows = await db
    .select({ passwordHash: schema.users.passwordHash })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  return NextResponse.json({ hasPassword: rows[0]?.passwordHash != null });
}
