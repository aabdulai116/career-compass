import { sql, type SQL } from "drizzle-orm";

/**
 * Guards against one client hammering an endpoint.
 *
 * Two implementations, and which one you get depends on whether there is a
 * database to share state through.
 *
 * rateLimit() is in memory. On serverless the limit is then per instance, so
 * it is a guard against a runaway or buggy client and not against anyone
 * spreading requests across instances deliberately. It stays because it costs
 * nothing, needs no database, and is the right answer when there is none.
 *
 * rateLimitShared() counts in Postgres, so every instance sees the same
 * number. It is one extra round trip on a request that is already talking to
 * the database anyway.
 */

/** Just the one method this needs, so a test can pass anything that has it. */
export interface SharedLimitDatabase {
  execute: (query: SQL) => Promise<unknown>;
}

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the next request would be allowed. */
  retryAfter: number;
}

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

/** Keeps the map from growing without bound on a long-lived instance. */
const sweep = (now: number, windowMs: number): void => {
  if (buckets.size < 5000) return;
  buckets.forEach((bucket, key) => {
    if (bucket.hits.every((at) => now - at > windowMs)) buckets.delete(key);
  });
};

export const rateLimit = (
  key: string,
  options: { limit: number; windowMs: number },
  now: number = Date.now(),
): RateLimitResult => {
  const { limit, windowMs } = options;
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((at) => now - at < windowMs);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0];
    buckets.set(key, bucket);
    return {
      ok: false,
      retryAfter: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)),
    };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  sweep(now, windowMs);
  return { ok: true, retryAfter: 0 };
};

/** Test seam; nothing in the app calls this. */
export const resetRateLimits = (): void => buckets.clear();

/* ---------------------------------------------------------------- shared */

/**
 * The same guard, counted in Postgres so every instance sees one number.
 *
 * This is a fixed window, not the sliding one above, and the difference is
 * worth being plain about: a fixed window lets through up to twice the limit
 * across a boundary - the tail of one window and the head of the next. A
 * sliding window in SQL means storing a row per request and counting them,
 * which is a write per request and a prune job, for a guard whose job is to
 * stop a loop rather than to be exact. Twice the limit is still a limit.
 *
 * The count is a single upsert, so two instances arriving together cannot
 * both read the same number and both decide they are under it. That race is
 * the whole reason to move this out of memory, and doing it in two statements
 * would reintroduce it.
 *
 * If the database cannot be reached the request is allowed. A limiter that
 * fails closed turns a database outage into a total outage, and the thing it
 * is protecting is already unavailable at that point anyway.
 */
export const rateLimitShared = async (
  db: SharedLimitDatabase,
  key: string,
  options: { limit: number; windowMs: number },
  now: Date = new Date(),
): Promise<RateLimitResult> => {
  const { limit, windowMs } = options;
  const cutoff = new Date(now.getTime() - windowMs);

  try {
    const rows = await db.execute(sql`
      INSERT INTO "rate_limit" ("key", "window_start", "hits")
      VALUES (${key}, ${now}, 1)
      ON CONFLICT ("key") DO UPDATE SET
        "window_start" = CASE
          WHEN "rate_limit"."window_start" <= ${cutoff} THEN ${now}
          ELSE "rate_limit"."window_start"
        END,
        "hits" = CASE
          WHEN "rate_limit"."window_start" <= ${cutoff} THEN 1
          ELSE "rate_limit"."hits" + 1
        END
      RETURNING "hits", EXTRACT(EPOCH FROM "window_start") AS "started"
    `);

    const row = (rows as unknown as { rows?: unknown[] }).rows ?? rows;
    const first = (Array.isArray(row) ? row[0] : undefined) as
      | { started: number | string; hits: number | string }
      | undefined;
    if (first === undefined) return { ok: true, retryAfter: 0 };

    const hits = Number(first.hits);
    if (hits <= limit) return { ok: true, retryAfter: 0 };

    // Epoch seconds, not the timestamp itself. A `timestamp without time
    // zone` comes back as a naive string with no offset, and new Date() reads
    // that as local time - the same trap syncTable documents, which here
    // quietly added the machine's UTC offset to every retry-after.
    const started = Number(first.started) * 1000;
    return {
      ok: false,
      retryAfter: Math.max(
        1,
        Math.ceil((windowMs - (now.getTime() - started)) / 1000),
      ),
    };
  } catch (error) {
    // Fail open, deliberately - see the note above.
    console.error("rate-limit: shared counter unavailable", error);
    return { ok: true, retryAfter: 0 };
  }
};

/**
 * Drop counters whose window is long past.
 *
 * Called opportunistically rather than on a schedule: there is no cron here,
 * and a table of dead counters is the only thing that grows without bound.
 */
export const pruneRateLimits = async (
  db: SharedLimitDatabase,
  olderThanMs: number,
  now: Date = new Date(),
): Promise<void> => {
  const cutoff = new Date(now.getTime() - olderThanMs);
  try {
    await db.execute(
      sql`DELETE FROM "rate_limit" WHERE "window_start" <= ${cutoff}`,
    );
  } catch (error) {
    console.error("rate-limit: prune failed", error);
  }
};
