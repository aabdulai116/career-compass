/**
 * Colour maths for the categorical palette check: OKLab, OKLCH, and a
 * simulation of the three common kinds of colour-vision deficiency.
 *
 * The point of simulating is that "these look different to me" is not the
 * test. Around one man in twelve sees red and green differently, and a
 * categorical palette that only separates by those two hues collapses into
 * one colour for them. That is checkable arithmetic, so it gets checked.
 */

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export const hexToRgb = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const rgbToHex = (rgb) =>
  "#" +
  rgb
    .map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, "0"))
    .join("");

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export const luminance = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/* ---------------------------------------------------------------- OKLab */

export const linearRgbToOklab = ([r, g, b]) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

export const oklabToLinearRgb = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

export const hexToOklab = (hex) => linearRgbToOklab(hexToRgb(hex).map(toLinear));

/** OKLCH (lightness, chroma, hue in degrees) to a hex, clamped into sRGB. */
export const oklchToHex = (L, C, hDeg) => {
  const h = (hDeg * Math.PI) / 180;
  const rgb = oklabToLinearRgb([L, C * Math.cos(h), C * Math.sin(h)]);
  return rgbToHex(rgb.map(toGamma));
};

/** True when the colour needed clamping, i.e. it is outside sRGB. */
export const outOfGamut = (L, C, hDeg) => {
  const h = (hDeg * Math.PI) / 180;
  return oklabToLinearRgb([L, C * Math.cos(h), C * Math.sin(h)]).some(
    (v) => v < -0.0001 || v > 1.0001,
  );
};

export const deltaE = (a, b) => {
  const [l1, a1, b1] = hexToOklab(a);
  const [l2, a2, b2] = hexToOklab(b);
  // ×100 so the numbers sit on the familiar Delta E scale.
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2) * 100;
};

/* ------------------------------------------------------------------ CVD */

// Viénot, Brettel & Mollon (1999) in LMS, as the usual 3x3 sRGB-linear
// approximations. Good enough to catch a palette that separates only by a
// red/green axis, which is the failure that matters.
const CVD = {
  protanopia: [
    [0.1121, 0.8853, -0.0005],
    [0.1127, 0.8897, -0.0001],
    [0.0045, 0.0085, 1.0000],
  ],
  deuteranopia: [
    [0.292, 0.7054, -0.0003],
    [0.2934, 0.7089, 0.0001],
    [-0.0195, 0.0333, 0.9912],
  ],
  tritanopia: [
    [1.0, 0.1559, -0.1376],
    [0.0, 0.8688, 0.1298],
    [0.0, 0.0469, 0.9531],
  ],
};

export const simulate = (hex, kind) => {
  const m = CVD[kind];
  const rgb = hexToRgb(hex).map(toLinear);
  const out = m.map((row) => row.reduce((sum, k, i) => sum + k * rgb[i], 0));
  return rgbToHex(out.map((v) => toGamma(clamp(v))));
};

export const CVD_KINDS = Object.keys(CVD);
