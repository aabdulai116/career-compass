import { readFileSync } from "node:fs";

/**
 * The token names globals.css actually defines.
 *
 * Tests that used to assert a colour was a hex literal now assert it is a
 * var() naming a token that exists. That is the stronger check: a typo in
 * var(--postive) is invisible in a screenshot of the theme it was written
 * for, and silently renders as nothing in every theme.
 */
const css = readFileSync(
  new URL("../../app/globals.css", import.meta.url),
  "utf8",
);

export const DEFINED_TOKENS = new Set(
  [...css.matchAll(/^\s*(--[\w-]+):/gm)].map((match) => match[1]),
);

/** Asserts a value is var(--something) and that the something is defined. */
export const expectDefinedToken = (value: string): void => {
  const match = /^var\((--[\w-]+)\)$/.exec(value);
  if (match === null) {
    throw new Error(`Expected a var(--token), got ${JSON.stringify(value)}`);
  }
  if (!DEFINED_TOKENS.has(match[1])) {
    throw new Error(`${match[1]} is not defined in globals.css`);
  }
};
