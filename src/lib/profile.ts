/**
 * The display name, as a pure function so the rule lives in one place.
 *
 * The name arrives from Google on first sign-in and can be changed here
 * afterwards, which means it is now user input that gets rendered on every
 * page: the avatar menu, the account page, and the initials in the header.
 * So it is validated once, in a function both the API route and the form can
 * call, rather than twice in two slightly different ways.
 */

/** Longer than any real name, short enough not to break the header. */
export const DISPLAY_NAME_MAX = 60;

/**
 * Control characters are stripped rather than rejected. A name pasted from a
 * PDF or a spreadsheet often carries a zero-width space or a stray newline,
 * and refusing the paste teaches nothing - the person cannot see the
 * character they are being told about.
 */
const CONTROL = /[\p{Cc}\p{Cf}]/gu;

/** Any run of whitespace, including the non-breaking kind, is one space. */
const WHITESPACE = /\s+/gu;

/**
 * Returns the name to store, or null when there is nothing usable in it.
 *
 * Null rather than a thrown error or an empty string: the caller has to
 * decide what an unusable name means, and for a PATCH that is a 400 while for
 * a form it is a disabled button.
 */
export const normalizeDisplayName = (raw: unknown): string | null => {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(CONTROL, "").replace(WHITESPACE, " ").trim();
  if (cleaned === "") return null;
  if (cleaned.length > DISPLAY_NAME_MAX) return null;
  return cleaned;
};

/**
 * Up to two initials for the avatar.
 *
 * Falls back to the email's first character, and then to a dash, because the
 * avatar is in the header on every page: it has to render something for an
 * account whose provider returned no name at all.
 */
export const initialsFor = (
  name: string | null | undefined,
  email: string | null | undefined,
): string => {
  const cleaned = normalizeDisplayName(name ?? "");
  if (cleaned !== null) {
    const words = cleaned.split(" ").filter((word) => /\p{L}|\p{N}/u.test(word));
    const letters = words
      .slice(0, 2)
      .map((word) => [...word][0] ?? "")
      .join("");
    if (letters !== "") return letters.toUpperCase();
  }
  const first = [...(email ?? "").trim()][0];
  return first === undefined ? "–" : first.toUpperCase();
};
