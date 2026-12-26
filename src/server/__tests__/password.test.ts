import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/server/password";

describe("password hashing", () => {
  it("accepts the password it hashed", async () => {
    const digest = await hashPassword("a reasonable passphrase");
    expect(await verifyPassword(digest, "a reasonable passphrase")).toBe(true);
  });

  it("rejects a wrong password without throwing", async () => {
    const digest = await hashPassword("a reasonable passphrase");
    expect(await verifyPassword(digest, "a reasonable passphrasE")).toBe(false);
    expect(await verifyPassword(digest, "")).toBe(false);
  });

  it("never stores the password itself", async () => {
    const digest = await hashPassword("hunter2hunter2");
    expect(digest).not.toContain("hunter2");
    expect(digest.startsWith("$argon2id$")).toBe(true);
  });

  it("gives a different digest each time, so equal passwords do not look equal", async () => {
    // Two accounts with the same password must not produce the same row,
    // or the table itself tells an attacker who to try first.
    const a = await hashPassword("the same password");
    const b = await hashPassword("the same password");
    expect(a).not.toBe(b);
    expect(await verifyPassword(a, "the same password")).toBe(true);
    expect(await verifyPassword(b, "the same password")).toBe(true);
  });

  it("throws rather than reporting a wrong password when the digest is unreadable", async () => {
    // A truncated column must not read as "wrong password", which would
    // lock the owner out while looking like an ordinary typo.
    await expect(verifyPassword("not-a-digest", "anything")).rejects.toThrow();
  });

  it("handles passwords with spaces and non-Latin characters", async () => {
    const password = "正しい 馬 battery ホチキス";
    const digest = await hashPassword(password);
    expect(await verifyPassword(digest, password)).toBe(true);
    expect(await verifyPassword(digest, password.trim() + " ")).toBe(false);
  });
});

describe("timing", () => {
  it("spends real work on an account that has no password", async () => {
    // The decoy must actually be hashed. A malformed digest throws at once,
    // which would leave "no such account" measurably faster than a wrong
    // password - the exact leak wasteTime exists to close.
    const { wasteTime } = await import("@/server/password");
    await wasteTime("warm up the lazy decoy");

    const started = performance.now();
    await wasteTime("some password");
    const spent = performance.now() - started;

    expect(spent).toBeGreaterThan(5);
  });
});
