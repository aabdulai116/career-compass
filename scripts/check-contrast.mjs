/**
 * Asserts the contrast ratios that src/app/globals.css claims to hold.
 *
 * It reads the tokens out of that file rather than keeping its own copy,
 * because a checker with its own copy of the palette only ever proves that
 * the copy is self-consistent. Changing a hex in globals.css is what this is
 * meant to catch, so that hex has to be the input.
 *
 * Run with: npm run check:contrast
 */
import { readFile } from "node:fs/promises";

const CSS = new URL("../src/app/globals.css", import.meta.url);

const srgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const linear = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (h) => {
  const [r, g, b] = srgb(h).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Every token block in the file, keyed by the theme its selector names. */
const parseThemes = (css) => {
  const themes = {};
  const blocks = css.matchAll(/(:root,\s*)?\[data-theme="(\w+)"\]\s*\{([^}]*)\}/g);
  for (const [, , name, body] of blocks) {
    const tokens = {};
    for (const [, key, value] of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)) {
      tokens[key] = value;
    }
    themes[name] = tokens;
  }
  return themes;
};

// label, foreground token, background token, minimum ratio.
const CHECKS = [
  ["foreground on background", "foreground", "background", 4.5],
  ["foreground on surface", "foreground", "surface", 4.5],
  ["foreground on surface-raised", "foreground", "surface-raised", 4.5],
  ["muted on background", "muted", "background", 4.5],
  ["muted on surface", "muted", "surface", 4.5],
  ["accent on background", "accent", "background", 4.5],
  ["accent on surface", "accent", "surface", 4.5],
  ["on-accent on accent", "on-accent", "accent", 4.5],
  ["accent-hover carries on-accent", "on-accent", "accent-hover", 4.5],
  ["positive on surface", "positive", "surface", 4.5],
  ["warning on surface", "warning", "surface", 4.5],
  ["danger on surface", "danger", "surface", 4.5],
  // Marks are judged at 3:1, not 4.5:1 - they are shapes, not text.
  ["chart-series on surface", "chart-series", "surface", 3],
  ["bid on surface", "bid", "surface", 3],
  ["ask on surface", "ask", "surface", 3],
  // A border that only divides needs to be visible; one that is the whole
  // outline of a control has to clear the 3:1 that applies to UI components.
  ["border on surface", "border", "surface", 1.5],
  ["border on background", "border", "background", 1.4],
  ["border-strong on surface", "border-strong", "surface", 3],
];

const themes = parseThemes(await readFile(CSS, "utf8"));
const names = Object.keys(themes);
if (names.length === 0) {
  console.error("No [data-theme] blocks found in globals.css.");
  process.exit(1);
}

let failures = 0;
for (const name of names) {
  const tokens = themes[name];
  console.log(`\n${name}`);
  for (const [label, fg, bg, min] of CHECKS) {
    if (!(fg in tokens) || !(bg in tokens)) {
      console.log(`  MISSING  ${label} (--${fg} / --${bg})`);
      failures += 1;
      continue;
    }
    const ratio = contrast(tokens[fg], tokens[bg]);
    const ok = ratio >= min;
    if (!ok) failures += 1;
    console.log(
      `  ${ok ? "ok  " : "FAIL"} ${ratio.toFixed(2).padStart(5)} (min ${min})  ${label}`,
    );
  }
}

// Every theme must define the same tokens, or a component styled for one
// theme silently falls back to an inherited value in another.
const expected = new Set(Object.keys(themes[names[0]]));
for (const name of names.slice(1)) {
  for (const key of expected) {
    if (!(key in themes[name])) {
      console.log(`\nFAIL  ${name} is missing --${key}`);
      failures += 1;
    }
  }
  for (const key of Object.keys(themes[name])) {
    if (!expected.has(key)) {
      console.log(`\nFAIL  ${name} defines --${key}, which light does not`);
      failures += 1;
    }
  }
}

console.log(
  failures === 0
    ? `\nAll ${names.length} themes pass.`
    : `\n${failures} failure(s).`,
);
process.exit(failures === 0 ? 0 : 1);
