import { hash, verify } from "@node-rs/argon2";

/**
 * Hashing, kept in one file so there is exactly one place that decides what
 * a stored password looks like.
 *
 * argon2id, which is what OWASP recommends for new work: it resists both GPU
 * cracking and the side-channel attacks that argon2i and argon2d each miss.
 * The parameters below are OWASP's second configuration - 19 MiB of memory,
 * two passes - which costs roughly 50ms per attempt on this hardware. That
 * is unnoticeable to someone signing in and ruinous to someone working
 * through a leaked table.
 */
const OPTIONS = {
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
} as const;

export const hashPassword = (password: string): Promise<string> =>
  hash(password, OPTIONS);

/**
 * False rather than a throw for a wrong password: that is an expected answer,
 * not an error. A malformed digest - a truncated column, a hash written by
 * some other library - does throw, and the caller must not treat that as
 * "wrong password", because it would lock the real owner out silently.
 */
export const verifyPassword = async (
  digest: string,
  password: string,
): Promise<boolean> => {
  try {
    return await verify(digest, password, OPTIONS);
  } catch (error) {
    if (
      error instanceof Error &&
      /invalid|parse|decoding|unsupported/i.test(error.message)
    ) {
      console.error("password: stored digest is unreadable", error.message);
      throw new Error("The stored password could not be read.");
    }
    return false;
  }
};

/**
 * Spend the same time on an account that has no password as on one that
 * does.
 *
 * Without this, "no such user" returns in a millisecond while a real user
 * takes fifty, and anyone with a stopwatch can work out which addresses have
 * accounts. The digest below is of a random string nobody holds.
 */
const DECOY =
  "$argon2id$v=19$m=19456,t=2,p=1$YWJjZGVmZ2hpamtsbW5vcA$3S1V7bQJ9jk4z0nE2mYfVYQmJ0sPzN5pQ1vXh8RZxLk";

export const wasteTime = async (password: string): Promise<void> => {
  try {
    await verify(DECOY, password, OPTIONS);
  } catch {
    // The point is the work, not the answer.
  }
};
