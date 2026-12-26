import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { rateLimitShared } from "@/server/rate-limit";

/** What the password routes share, so the rules are written once. */

export interface Found {
  id: string;
  email: string | null;
  name: string | null;
  passwordHash: string | null;
}

/**
 * Addresses are matched without regard to case.
 *
 * Google hands back a lowercased address, but somebody typing their own
 * email into a sign-in box will capitalise it sooner or later, and being
 * told "wrong password" because of a capital letter is indistinguishable
 * from being told the password is wrong.
 */
export const normalizeEmail = (raw: unknown): string | null => {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null;
  if (value.length > 254) return null;
  return value;
};

export const findByEmail = async (email: string): Promise<Found | null> => {
  const db = getDb();
  if (db === null) return null;

  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      passwordHash: schema.users.passwordHash,
    })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${email}`)
    .limit(1);

  return rows[0] ?? null;
};

/**
 * The address a request came from, as far as it can be known.
 *
 * Behind Vercel the left-most entry is the client. It is spoofable in
 * general, which is why it limits alongside the email rather than instead
 * of it: one attacker rotating addresses still runs into the per-account
 * limit, and one account under attack from many addresses still runs into
 * the per-address one.
 */
export const clientAddress = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

/**
 * Two limits per attempt: one on the account, one on where it came from.
 * Returns a response when either is exhausted.
 */
export const limitAttempt = async (
  request: Request,
  kind: string,
  email: string,
  perEmail: { limit: number; windowMs: number },
  perAddress: { limit: number; windowMs: number },
): Promise<NextResponse | null> => {
  const db = getDb();
  if (db === null) return null;

  for (const [key, options] of [
    [`${kind}:email:${email}`, perEmail],
    [`${kind}:ip:${clientAddress(request)}`, perAddress],
  ] as const) {
    const limit = await rateLimitShared(db, key, options);
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many attempts. Try again shortly." },
        { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
      );
    }
  }

  return null;
};

/** The same answer for a wrong password and an address with no account. */
export const WRONG = "That email and password do not match an account.";
