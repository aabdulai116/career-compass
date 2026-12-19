import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb, schema } from "@/db";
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
