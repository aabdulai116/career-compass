import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

/**
 * Starting a session for someone who signed in with a password.
 *
 * Auth.js's own Credentials provider cannot be used here: it only works when
 * sessions are JSON Web Tokens, and this app keeps sessions in the database
 * on purpose. A row can be revoked - signing out really ends the session,
 * and deleting an account really ends every session it had. A JWT cannot be
 * withdrawn before it expires, so adopting one for a password feature would
 * have quietly weakened sign-out for the Google and email users too.
 *
 * So the session is created the same way the adapter creates one, and the
 * same cookie is set. Auth.js reads that cookie, looks the row up, and
 * neither knows nor cares which route wrote it.
 */

/**
 * The cookie Auth.js reads, prefixed on https exactly as it prefixes it.
 * One constant, because a mismatch between what is written here and what
 * Auth.js looks for shows up only as a sign-in that silently does nothing.
 */
export const sessionCookieName = (secure: boolean): string =>
  secure ? "__Secure-authjs.session-token" : "authjs.session-token";

/**
 * Whether this request arrived over https, which is what decides the
 * cookie's name and its Secure flag.
 *
 * Auth.js decides this from the site URL, not from NODE_ENV. Keying it off
 * the environment instead looks right and is wrong in one case that matters:
 * a production build served over http, which is what `next start` gives you
 * locally. There the session would be written under the __Secure- name while
 * Auth.js looked for the plain one - and a browser rejects a __Secure-
 * cookie over http outright, so sign-in would appear to do nothing at all.
 */
const isHttps = (headers: Headers, url: string): boolean => {
  const forwarded = headers.get("x-forwarded-proto");
  if (forwarded !== null) return forwarded.split(",")[0]?.trim() === "https";
  return url.startsWith("https://");
};

/** Auth.js's own default session length. */
const THIRTY_DAYS = 30 * 24 * 60 * 60;

export const startSession = async (
  userId: string,
  request: Request,
): Promise<void> => {
  const db = getDb();
  if (db === null) throw new Error("No database is configured.");

  const sessionToken = crypto.randomUUID();
  const expires = new Date(Date.now() + THIRTY_DAYS * 1000);

  await db.insert(schema.sessions).values({ sessionToken, userId, expires });

  const jar = await cookies();
  const secure = isHttps(request.headers, request.url);
  jar.set(sessionCookieName(secure), sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure,
    expires,
  });
};

/**
 * End the session this request arrived with.
 *
 * Changing a password ends the others; this is what keeps the person who
 * just changed it signed in on the device they changed it from.
 */
export const currentSessionToken = async (
  request: Request,
): Promise<string | null> => {
  const jar = await cookies();
  const secure = isHttps(request.headers, request.url);
  return jar.get(sessionCookieName(secure))?.value ?? null;
};

/**
 * Sign out everywhere else.
 *
 * A password change exists to lock somebody out: whoever knew the old
 * password may still be holding a session, and leaving those alive makes
 * the change cosmetic.
 */
export const endOtherSessions = async (
  userId: string,
  keep: string | null,
): Promise<void> => {
  const db = getDb();
  if (db === null) return;

  const rows = await db
    .select({ sessionToken: schema.sessions.sessionToken })
    .from(schema.sessions)
    .where(eq(schema.sessions.userId, userId));

  for (const row of rows) {
    if (row.sessionToken === keep) continue;
    await db
      .delete(schema.sessions)
      .where(eq(schema.sessions.sessionToken, row.sessionToken));
  }
};
