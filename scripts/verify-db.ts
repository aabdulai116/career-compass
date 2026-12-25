/**
 * Checks that DATABASE_URL points at a database with the schema this app
 * expects. Run it after `npm run db:migrate`, or any time sync misbehaves and
 * you want to know whether the database or the app is at fault.
 *
 *   npm run db:verify
 */
import { config } from "dotenv";
import { is } from "drizzle-orm";
import { PgTable, getTableConfig } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "@/db/schema";

config({ path: ".env.local", quiet: true });

/**
 * Taken from the schema rather than written out by hand.
 *
 * The hand-written list is how this script came to report "schema is
 * complete" while two tables were missing: `deletion` and `rate_limit` were
 * added to the schema, migrations were generated for them, and nobody
 * remembered the third place that enumerated the same tables. Sync had been
 * failing in production for everyone signed in, and the one tool built to
 * catch exactly that said everything was fine.
 *
 * Deriving it means a table cannot exist in the schema and be absent here.
 */
const EXPECTED = Object.values(schema)
  .flatMap((value) => (is(value, PgTable) ? [getTableConfig(value).name] : []))
  .sort();

const main = async (): Promise<void> => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. See docs/SETUP.md.");
    process.exitCode = 1;
    return;
  }

  // Never print the password, even in an error.
  const host = new URL(url).host;
  console.log(`Connecting to ${host}\n`);

  const pool = new Pool({ connectionString: url });
  try {
    const { rows } = await pool.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public' order by 1",
    );
    const found = new Set(rows.map((r) => r.tablename));

    EXPECTED.forEach((table) => {
      console.log(`  ${found.has(table) ? "ok  " : "MISS"} ${table}`);
    });

    const missing = EXPECTED.filter((t) => !found.has(t));
    const extra = [...found].filter((t) => !EXPECTED.includes(t));

    if (extra.length > 0) console.log(`\n  also present: ${extra.join(", ")}`);

    const counts = await Promise.all(
      ["user", "skill_progress", "problem_progress"].map(async (table) => {
        const result = await pool.query<{ n: string }>(
          `select count(*)::text as n from "${table}"`,
        );
        return `${table}=${result.rows[0].n}`;
      }),
    );
    console.log(`\n  rows: ${counts.join("  ")}`);

    if (missing.length > 0) {
      console.error(`\n${missing.length} table(s) missing. Run: npm run db:migrate`);
      process.exitCode = 1;
      return;
    }
    console.log("\nSchema is complete. The database is ready.");
  } finally {
    await pool.end();
  }
};

void main();
