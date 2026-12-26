import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb, schema } from "@/db";
import { normalizeDisplayName, DISPLAY_NAME_MAX } from "@/lib/profile";
import { pruneRateLimits, rateLimitShared } from "@/server/rate-limit";

export const runtime = "nodejs";

/**
 * Delete the account and everything attached to it.
 *
 * Every progress table cascades from the user row, so one delete removes the
 * lot. This exists because the moment other people's data is involved, "let
 * me out" has to be a button rather than an email to me.
 */
export async function DELETE(): Promise<NextResponse> {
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

  // Three a minute. Deleting an account is a thing you do once, so anything
  // above that is a stuck button or a script, and this is the one endpoint
  // where letting a retry loop through costs a cascade across every table.
  const limit = await rateLimitShared(db, `account-delete:${userId}`, {
    limit: 3,
    windowMs: 60_000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many attempts. Try again shortly." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  // Nothing here runs on a schedule, so the counters are swept from the one
  // endpoint nobody hits often. An hour is far past any window in use.
  await pruneRateLimits(db, 60 * 60_000);

  // The sync route has always caught this; this one never did. An unhandled
  // rejection here is a 500 with a stack trace on the one request where the
  // person is already anxious about whether it worked - and "500" does not
  // tell them whether their account is gone or still there. It is also the
  // request they are most likely to retry, which is why the limiter above
  // comes first.
  try {
    await db.delete(schema.users).where(eq(schema.users.id, userId));
  } catch (error) {
    console.error("account: delete failed", error);
    return NextResponse.json(
      {
        error:
          "The database is unavailable, so nothing was deleted. Your account is unchanged - try again shortly.",
      },
      { status: 503, headers: { "retry-after": "30" } },
    );
  }

  return NextResponse.json({ deleted: true });
}

/**
 * Read the profile behind the session.
 *
 * The session carries the name and email already, but not when the account
 * was created, and "member since" is the one fact on the profile page that
 * cannot be derived from anything the client holds.
 */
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

  try {
    const rows = await db
      .select({
        name: schema.users.name,
        email: schema.users.email,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);

    const row = rows[0];
    if (row === undefined) {
      return NextResponse.json({ error: "No such account." }, { status: 404 });
    }

    return NextResponse.json({
      name: row.name,
      email: row.email,
      // An ISO string rather than a Date, which JSON would stringify anyway -
      // being explicit keeps the client from having to guess the shape.
      createdAt: row.createdAt?.toISOString() ?? null,
    });
  } catch (error) {
    console.error("account: read failed", error);
    return NextResponse.json(
      { error: "The database is unavailable." },
      { status: 503, headers: { "retry-after": "30" } },
    );
  }
}

/**
 * Change the display name.
 *
 * The only editable field there is. Everything else on the profile comes from
 * the identity provider and should keep coming from there: an email you can
 * type is an email that stops matching the account you sign in with.
 */
export async function PATCH(request: Request): Promise<NextResponse> {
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

  // Twenty a minute. Renaming yourself is rare, and the form only sends on
  // submit, so anything above this is a stuck key or a script.
  const limit = await rateLimitShared(db, `account-patch:${userId}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many changes. Try again shortly." },
      { status: 429, headers: { "retry-after": String(limit.retryAfter) } },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const raw =
    body !== null && typeof body === "object" && "name" in body
      ? (body as { name: unknown }).name
      : undefined;

  const name = normalizeDisplayName(raw);
  if (name === null) {
    return NextResponse.json(
      {
        error: `A name is required, and it has to be ${DISPLAY_NAME_MAX} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  try {
    await db
      .update(schema.users)
      .set({ name })
      .where(eq(schema.users.id, userId));
  } catch (error) {
    console.error("account: rename failed", error);
    return NextResponse.json(
      { error: "The database is unavailable, so the name is unchanged." },
      { status: 503, headers: { "retry-after": "30" } },
    );
  }

  return NextResponse.json({ name });
}
