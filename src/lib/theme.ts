/**
 * Theme selection, as pure functions.
 *
 * The one hard part of a theme switcher is not the switching, it is the first
 * paint: the stylesheet cannot know the stored choice, so a page that waits
 * for React shows the wrong theme for a frame. That is the white flash on a
 * dark theme, and it is worst in exactly the situation midnight exists for.
 *
 * So the choice is applied by a tiny script that runs before the body is
 * painted (THEME_SCRIPT), and React only ever re-applies what is already
 * there. Everything that script needs to decide is in this file, so the
 * decision is testable rather than trapped in a string.
 */

export const THEMES = ["light", "dark", "midnight"] as const;
export type Theme = (typeof THEMES)[number];

/** What the user picked. "system" defers to the operating system. */
export const PREFERENCES = ["system", ...THEMES] as const;
export type ThemePreference = (typeof PREFERENCES)[number];

export const DEFAULT_PREFERENCE: ThemePreference = "system";

/** Deliberately not the progress key: this is a device setting, not progress. */
export const THEME_STORAGE_KEY = "career-compass:theme";

/** Which dark theme "system" means when the OS asks for dark. */
export const SYSTEM_DARK: Theme = "dark";

export const isThemePreference = (value: unknown): value is ThemePreference =>
  typeof value === "string" &&
  (PREFERENCES as readonly string[]).includes(value);

/**
 * Anything unreadable becomes the default rather than throwing: this runs
 * before the app does, and a corrupt value in storage must not stop the page
 * from rendering at all.
 */
export const readPreference = (raw: unknown): ThemePreference =>
  isThemePreference(raw) ? raw : DEFAULT_PREFERENCE;

/** The theme to actually apply, given the choice and what the OS reports. */
export const resolveTheme = (
  preference: ThemePreference,
  systemPrefersDark: boolean,
): Theme =>
  preference === "system"
    ? systemPrefersDark
      ? SYSTEM_DARK
      : "light"
    : preference;

export const THEME_LABEL: Record<ThemePreference, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
  midnight: "Midnight",
};

export const THEME_BLURB: Record<ThemePreference, string> = {
  system: "Follow this device's setting.",
  light: "Warm paper, dark ink.",
  dark: "The usual dark surface.",
  midnight: "Deeper and dimmer, for a dark room.",
};

/**
 * Runs in <head>, before the body paints. Kept small and dependency-free on
 * purpose - it is inlined into the HTML, so every byte is on the critical
 * path and anything it throws is a blank page. Hence the try/catch: a browser
 * with storage blocked still gets a themed page, just not a remembered one.
 */
export const THEME_SCRIPT = `
(function(){
  try {
    var stored = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    var prefs = ${JSON.stringify(PREFERENCES)};
    var pref = prefs.indexOf(stored) === -1 ? ${JSON.stringify(DEFAULT_PREFERENCE)} : stored;
    var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var theme = pref === 'system' ? (dark ? ${JSON.stringify(SYSTEM_DARK)} : 'light') : pref;
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
`.trim();
