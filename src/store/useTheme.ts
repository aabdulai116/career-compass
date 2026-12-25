"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_PREFERENCE,
  THEME_STORAGE_KEY,
  readPreference,
  resolveTheme,
  type Theme,
  type ThemePreference,
} from "@/lib/theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/*
 * Both of the things this hook reads - the stored choice and the OS setting -
 * live outside React and change outside React, so they are read with
 * useSyncExternalStore rather than copied into state in an effect. Copying
 * them would mean a render with the wrong value followed by a second render,
 * which React now warns about, and it would leave two tabs disagreeing about
 * the theme until one of them reloaded.
 */

/** Listeners for changes made in this tab; other tabs arrive as "storage". */
const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((listener) => listener());

const subscribePreference = (onChange: () => void): (() => void) => {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};

const preferenceSnapshot = (): ThemePreference => {
  try {
    return readPreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    // Storage can be blocked. The page is still themed, just not remembered.
    return DEFAULT_PREFERENCE;
  }
};

const subscribeSystem = (onChange: () => void): (() => void) => {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

const systemSnapshot = (): boolean => window.matchMedia(DARK_QUERY).matches;

export interface ThemeControls {
  /** What the user chose, which may be "system". */
  preference: ThemePreference;
  /** What is actually on screen right now. */
  theme: Theme;
  setPreference: (next: ThemePreference) => void;
  /** False during the server render and the first client render. */
  ready: boolean;
}

export const useTheme = (): ThemeControls => {
  // The server has no storage and no OS setting, so both server snapshots
  // report the default and `ready` is false for that render. The UI shows no
  // selection rather than guessing: rendering "System" when the stored answer
  // is "Midnight" is a worse lie than rendering nothing for one frame.
  const preference = useSyncExternalStore(
    subscribePreference,
    preferenceSnapshot,
    () => DEFAULT_PREFERENCE,
  );
  const systemDark = useSyncExternalStore(
    subscribeSystem,
    systemSnapshot,
    () => false,
  );
  const ready = useSyncExternalStore(
    subscribePreference,
    () => true,
    () => false,
  );

  const theme = resolveTheme(preference, systemDark);

  // The inline script in the layout already applied the stored theme before
  // the first paint, so this effect is not what prevents the flash - it is
  // what keeps the attribute correct afterwards, when the choice changes here
  // or in another tab or the OS flips. Writing one attribute is idempotent.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setPreference = useCallback((next: ThemePreference): void => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Same as above: it applies for this visit, just not the next one.
    }
    emit();
  }, []);

  return { preference, theme, setPreference, ready };
};
