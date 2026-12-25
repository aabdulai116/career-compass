"use client";

import { Check, Monitor, Moon, Stars, Sun } from "lucide-react";
import type { JSX } from "react";
import {
  PREFERENCES,
  THEME_BLURB,
  THEME_LABEL,
  type ThemePreference,
} from "@/lib/theme";
import { useTheme } from "@/store/useTheme";

const ICON: Record<ThemePreference, JSX.Element> = {
  system: <Monitor className="size-4" aria-hidden />,
  light: <Sun className="size-4" aria-hidden />,
  dark: <Moon className="size-4" aria-hidden />,
  midnight: <Stars className="size-4" aria-hidden />,
};

/**
 * A radio group rather than a cycling button: four options do not fit a
 * single toggle, and "what is it set to" should be readable without
 * clicking through to find out.
 */
export function ThemePicker(): JSX.Element {
  const { preference, theme, setPreference, ready } = useTheme();

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-sm font-semibold">Appearance</h2>
      <p className="mt-0.5 text-xs text-[var(--muted)]">
        Stored on this device, so it applies before the page draws rather than
        after.
      </p>

      <div
        role="radiogroup"
        aria-label="Theme"
        className="mt-3 grid gap-1.5 sm:grid-cols-2"
      >
        {PREFERENCES.map((option) => {
          const selected = ready && preference === option;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPreference(option)}
              className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors"
              style={{
                borderColor: selected ? "var(--accent)" : "var(--border)",
                background: selected
                  ? "color-mix(in oklab, var(--accent) 10%, transparent)"
                  : "transparent",
              }}
            >
              <span
                style={{ color: selected ? "var(--accent)" : "var(--muted)" }}
              >
                {ICON[option]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">
                  {THEME_LABEL[option]}
                </span>
                <span className="block text-xs text-[var(--muted)]">
                  {THEME_BLURB[option]}
                </span>
              </span>
              {selected && (
                <Check
                  className="size-4 shrink-0"
                  style={{ color: "var(--accent)" }}
                  aria-hidden
                />
              )}
            </button>
          );
        })}
      </div>

      {ready && preference === "system" && (
        <p className="mt-2.5 text-xs text-[var(--muted)]">
          Following this device, which is currently {THEME_LABEL[theme]}.
        </p>
      )}
    </section>
  );
}
