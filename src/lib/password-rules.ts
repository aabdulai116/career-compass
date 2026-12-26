/**
 * What counts as an acceptable password, as a pure function so the form and
 * the API route agree. The form shows the problems while you type; the route
 * is what actually enforces them, because anyone can skip the form.
 *
 * The rules follow NIST 800-63B rather than the familiar
 * one-capital-one-number-one-symbol school: length is what makes a password
 * hard to guess, and composition rules mostly produce Password1! - a string
 * that satisfies every rule and appears in every breach list.
 */

/** Long enough to be worth hashing. Shorter than this is a word, not a secret. */
export const PASSWORD_MIN = 10;

/**
 * argon2 hashes whatever it is given, so an unbounded password is an
 * unbounded amount of work for one request.
 */
export const PASSWORD_MAX = 128;

/**
 * Not a breach corpus - a few thousand entries cannot be shipped to the
 * browser - but the handful that people actually type when a box demands ten
 * characters.
 */
const OBVIOUS = new Set([
  "password",
  "password1",
  "password123",
  "passw0rd",
  "1234567890",
  "12345678901",
  "123456789012",
  "qwertyuiop",
  "letmein123",
  "iloveyou1",
  "administrator",
  "careercompass",
  "compass123",
]);

export interface PasswordProblem {
  /** Stable key, so a test asserts on this rather than on wording. */
  code:
    | "too-short"
    | "too-long"
    | "obvious"
    | "contains-email"
    | "whitespace-only";
  message: string;
}

/**
 * Returns every problem, not the first.
 *
 * Reporting one at a time turns choosing a password into a guessing game
 * where each attempt reveals one more rule.
 */
export const checkPassword = (
  password: string,
  email?: string,
): PasswordProblem[] => {
  const problems: PasswordProblem[] = [];

  if (password.trim() === "") {
    problems.push({
      code: "whitespace-only",
      message: "A password of only spaces is not one.",
    });
    return problems;
  }

  if (password.length < PASSWORD_MIN) {
    problems.push({
      code: "too-short",
      message: `At least ${PASSWORD_MIN} characters.`,
    });
  }

  if (password.length > PASSWORD_MAX) {
    problems.push({
      code: "too-long",
      message: `At most ${PASSWORD_MAX} characters.`,
    });
  }

  const flat = password.toLowerCase().replace(/\s+/g, "");
  if (OBVIOUS.has(flat)) {
    problems.push({
      code: "obvious",
      message: "That is one of the first passwords anyone would try.",
    });
  }

  // The local part only: half the world's addresses end in gmail.com, and
  // rejecting every password containing "gmail" helps nobody.
  const local = (email ?? "").split("@")[0]?.toLowerCase() ?? "";
  if (local.length >= 4 && flat.includes(local)) {
    problems.push({
      code: "contains-email",
      message: "Do not put your email address in your password.",
    });
  }

  return problems;
};

/** The whole check as one boolean, for a disabled button. */
export const passwordOk = (password: string, email?: string): boolean =>
  checkPassword(password, email).length === 0;
