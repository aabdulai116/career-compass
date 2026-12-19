import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { schema } from "@/db";
import {
  pruneRateLimits,
  rateLimitShared,
  type SharedLimitDatabase,
} from "@/server/rate-limit";

/**
 * Real Postgres, in this process, through the real migration - the counter is
 * one upsert and the thing being tested is what Postgres does with it, so a
 * fake would be testing the fake.
 */
let db: SharedLimitDatabase;
let client: PGlite;

const WINDOW = 60_000;
const AT = (iso: string): Date => new Date(iso);
const START = AT("2026-12-19T12:00:00.000Z");

beforeAll(async () => {
  client = new PGlite();
  db = drizzle(client, { schema }) as unknown as SharedLimitDatabase;

  const dir = resolve(process.cwd(), "drizzle");
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    const sql = readFileSync(resolve(dir, name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") await client.exec(trimmed);
    }
  }
});

beforeEach(async () => {
  await client.exec(`DELETE FROM "rate_limit"`);
});

const hit = (key: string, limit: number, now: Date) =>
  rateLimitShared(db, key, { limit, windowMs: WINDOW }, now);

describe("rateLimitShared", () => {
  it("allows requests up to the limit", async () => {
    for (let i = 0; i < 3; i += 1) {
      expect((await hit("a", 3, START)).ok).toBe(true);
    }
  });

  it("refuses the one after the limit", async () => {
    for (let i = 0; i < 3; i += 1) await hit("b", 3, START);
    const blocked = await hit("b", 3, START);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBe(60);
  });

  it("counts each key separately", async () => {
    for (let i = 0; i < 3; i += 1) await hit("sync:one", 3, START);
    expect((await hit("sync:one", 3, START)).ok).toBe(false);
    expect((await hit("sync:two", 3, START)).ok).toBe(true);
  });

  it("is one shared count, not one per caller", async () => {
    // The whole point: two serverless instances arriving at once must not
    // both read the same number and both decide they are under the limit.
    const results = await Promise.all(
      Array.from({ length: 6 }, () => hit("burst", 3, START)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(3);
    expect(results.filter((r) => !r.ok)).toHaveLength(3);
  });

  it("starts again once the window has passed", async () => {
    for (let i = 0; i < 3; i += 1) await hit("c", 3, START);
    expect((await hit("c", 3, START)).ok).toBe(false);

    const later = new Date(START.getTime() + WINDOW + 1);
    expect((await hit("c", 3, later)).ok).toBe(true);
  });

  it("counts down the retry as the window runs out", async () => {
    for (let i = 0; i < 3; i += 1) await hit("d", 3, START);
    const halfway = new Date(START.getTime() + 30_000);
    expect((await hit("d", 3, halfway)).retryAfter).toBe(30);
  });

  it("allows the request when the database is unreachable", async () => {
    // Failing closed would turn a database outage into a total outage.
    const broken: SharedLimitDatabase = {
      execute: () => Promise.reject(new Error("connection terminated")),
    };
    const result = await rateLimitShared(broken, "e", {
      limit: 1,
      windowMs: WINDOW,
    });
    expect(result.ok).toBe(true);
  });
});

describe("pruneRateLimits", () => {
  it("drops counters past the cutoff and keeps live ones", async () => {
    await hit("old", 10, AT("2026-12-19T10:00:00.000Z"));
    await hit("new", 10, START);

    await pruneRateLimits(db, 60 * 60_000, START);

    const rows = await client.query<{ key: string }>(
      `SELECT "key" FROM "rate_limit"`,
    );
    expect(rows.rows.map((r) => r.key)).toEqual(["new"]);
  });
});
