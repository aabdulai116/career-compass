import { describe, expect, it } from "vitest";
import {
  DEFAULT_PREFERENCE,
  PREFERENCES,
  SYSTEM_DARK,
  THEMES,
  THEME_BLURB,
  THEME_LABEL,
  THEME_SCRIPT,
  isThemePreference,
  readPreference,
  resolveTheme,
} from "@/lib/theme";

describe("resolveTheme", () => {
  it("follows the OS when the choice is system", () => {
    expect(resolveTheme("system", true)).toBe(SYSTEM_DARK);
    expect(resolveTheme("system", false)).toBe("light");
  });

  it.each(THEMES)("ignores the OS once %s is chosen explicitly", (theme) => {
    expect(resolveTheme(theme, true)).toBe(theme);
    expect(resolveTheme(theme, false)).toBe(theme);
  });

  it("only ever returns a real theme", () => {
    for (const pref of PREFERENCES) {
      for (const dark of [true, false]) {
        expect(THEMES).toContain(resolveTheme(pref, dark));
      }
    }
  });
});

describe("readPreference", () => {
  it.each(PREFERENCES)("keeps %s", (pref) => {
    expect(readPreference(pref)).toBe(pref);
  });

  it.each([null, undefined, "", "neon", 7, {}, []])(
    "falls back to the default for %j rather than throwing",
    (bad) => {
      expect(readPreference(bad)).toBe(DEFAULT_PREFERENCE);
    },
  );

  it("rejects a theme-shaped string that is not one", () => {
    expect(isThemePreference("Dark")).toBe(false);
    expect(isThemePreference("dark")).toBe(true);
  });
});

describe("the inline script", () => {
  it("names every preference it has to recognise", () => {
    for (const pref of PREFERENCES) {
      expect(THEME_SCRIPT).toContain(pref);
    }
  });

  it("decides the same way resolveTheme does", () => {
    // The script cannot import resolveTheme - it runs before any module
    // loads - so this runs the real script text against a fake document and
    // compares the result with the function, for every input.
    for (const pref of PREFERENCES) {
      for (const dark of [true, false]) {
        const element = { dataset: {} as { theme?: string } };
        const context = {
          localStorage: { getItem: () => pref },
          window: { matchMedia: () => ({ matches: dark }) },
          document: { documentElement: element },
        };
        new Function(
          "localStorage",
          "window",
          "document",
          THEME_SCRIPT,
        )(context.localStorage, context.window, context.document);
        expect(element.dataset.theme).toBe(resolveTheme(pref, dark));
      }
    }
  });

  it("still themes the page when storage throws", () => {
    const element = { dataset: {} as { theme?: string } };
    new Function("localStorage", "window", "document", THEME_SCRIPT)(
      {
        getItem: () => {
          throw new Error("storage disabled");
        },
      },
      { matchMedia: () => ({ matches: false }) },
      { documentElement: element },
    );
    expect(element.dataset.theme).toBe("light");
  });

  it("treats an unknown stored value as the default", () => {
    const element = { dataset: {} as { theme?: string } };
    new Function("localStorage", "window", "document", THEME_SCRIPT)(
      { getItem: () => "neon" },
      { matchMedia: () => ({ matches: true }) },
      { documentElement: element },
    );
    expect(element.dataset.theme).toBe(resolveTheme(DEFAULT_PREFERENCE, true));
  });
});

describe("the labels", () => {
  it("names and describes every preference the switcher can show", () => {
    for (const pref of PREFERENCES) {
      expect(THEME_LABEL[pref]).toBeTruthy();
      expect(THEME_BLURB[pref]).toBeTruthy();
    }
  });
});
