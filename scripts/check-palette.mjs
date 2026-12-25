/**
 * Asserts the categorical palette in globals.css stays usable.
 *
 * Three things are checked, per theme, reading the tokens out of the CSS:
 *
 *   1. Every mark clears 3:1 against that theme's surface. A mark is a shape,
 *      not text, so 3:1 is the bar - but it is a bar, and the old palette's
 *      pale yellow did not clear it on white.
 *   2. Adjacent marks differ by Delta E >= 15 in OKLab for normal vision.
 *   3. Adjacent marks still differ by >= 8 after simulating protanopia,
 *      deuteranopia and tritanopia.
 *
 * The third is the point of the whole file. Around one man in twelve sees
 * red and green differently, and the palette this replaced - Tailwind's
 * default 400-level hues - separated two of its domains by exactly those two
 * hues. It scored 8.2 under deuteranopia, which is a pass by a rounding
 * error. This one scores 9.6 at worst and 11.7 at best.
 *
 * Run with: npm run check:palette
 */
import { readFile } from "node:fs/promises";
import { CVD_KINDS, contrast, deltaE, simulate } from "./palette-lib.mjs";

const MIN_CONTRAST = 3;
const MIN_NORMAL = 15;
const MIN_CVD = 8;

const css = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");

const themes = {};
for (const [, name, body] of css.matchAll(
  /(?::root,\s*)?\[data-theme="(\w+)"\]\s*\{([^}]*)\}/g,
)) {
  const tokens = {};
  for (const [, key, value] of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    tokens[key] = value;
  }
  themes[name] = tokens;
}

let failures = 0;
const fail = (message) => {
  console.log(`  FAIL  ${message}`);
  failures += 1;
};

for (const [name, tokens] of Object.entries(themes)) {
  const marks = Object.keys(tokens)
    .filter((key) => /^domain-\d+$/.test(key))
    .sort((a, b) => Number(a.split("-")[1]) - Number(b.split("-")[1]))
    .map((key) => tokens[key]);

  console.log(`\n${name}  (${marks.length} marks)`);
  if (marks.length === 0) {
    fail("no --domain-N tokens found");
    continue;
  }

  const surface = tokens.surface;
  let worstContrast = Infinity;
  marks.forEach((mark, i) => {
    const ratio = contrast(mark, surface);
    worstContrast = Math.min(worstContrast, ratio);
    if (ratio < MIN_CONTRAST) {
      fail(`--domain-${i + 1} ${mark} is ${ratio.toFixed(2)} on surface (min ${MIN_CONTRAST})`);
    }
  });

  let worstNormal = Infinity;
  let worstCvd = Infinity;
  for (let i = 0; i < marks.length - 1; i += 1) {
    const [a, b] = [marks[i], marks[i + 1]];
    const normal = deltaE(a, b);
    worstNormal = Math.min(worstNormal, normal);
    if (normal < MIN_NORMAL) {
      fail(`--domain-${i + 1} and --domain-${i + 2} differ by ${normal.toFixed(1)} (min ${MIN_NORMAL})`);
    }
    for (const kind of CVD_KINDS) {
      const seen = deltaE(simulate(a, kind), simulate(b, kind));
      worstCvd = Math.min(worstCvd, seen);
      if (seen < MIN_CVD) {
        fail(`--domain-${i + 1} and --domain-${i + 2} differ by ${seen.toFixed(1)} under ${kind} (min ${MIN_CVD})`);
      }
    }
  }

  console.log(
    `  contrast ${worstContrast.toFixed(2)} (min ${MIN_CONTRAST}) · ` +
      `adjacent ${worstNormal.toFixed(1)} (min ${MIN_NORMAL}) · ` +
      `worst colour-blind ${worstCvd.toFixed(1)} (min ${MIN_CVD})`,
  );
}

console.log(failures === 0 ? "\nPalette passes in every theme." : `\n${failures} failure(s).`);
process.exit(failures === 0 ? 0 : 1);
