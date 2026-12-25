"use client";

import { Check, Monitor, Moon, Stars, Sun } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";
import {
  PREFERENCES,
  THEME_LABEL,
  type ThemePreference,
} from "@/lib/theme";
import { useTheme } from "@/store/useTheme";

const ICON: Record<ThemePreference, typeof Monitor> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
  midnight: Stars,
};

/**
 * The full picker lives in Settings, but a setting you can only reach by
 * finding the right page is one most people never find. This is the same
 * choice in the header: a menu rather than a cycling button, because four
 * options means a cycle hides where you are and how to get back.
 */
export function ThemeMenu(): JSX.Element {
  const { preference, theme, setPreference, ready } = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent): void => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);

  // Before hydration there is no stored answer to show, so the trigger wears
  // the neutral icon rather than guessing and correcting itself a frame later.
  const Trigger = ready ? ICON[preference] : Monitor;

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Theme${ready ? `: ${THEME_LABEL[preference]}` : ""}`}
        onClick={() => setOpen((was) => !was)}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors lg:px-3 ${
          open
            ? "bg-[var(--surface-raised)] text-[var(--foreground)]"
            : "text-[var(--muted)] hover:text-[var(--foreground)]"
        }`}
      >
        <Trigger className="size-4 shrink-0" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Theme"
          className="absolute right-0 z-50 mt-1 w-44 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg"
        >
          {PREFERENCES.map((option) => {
            const Icon = ICON[option];
            const selected = ready && preference === option;
            return (
              <button
                key={option}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  setPreference(option);
                  close();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-raised)]"
              >
                <Icon
                  className="size-4 shrink-0"
                  style={{
                    color: selected ? "var(--accent)" : "var(--muted)",
                  }}
                  aria-hidden
                />
                <span className="flex-1">{THEME_LABEL[option]}</span>
                {selected && (
                  <Check
                    className="size-3.5 shrink-0"
                    style={{ color: "var(--accent)" }}
                    aria-hidden
                  />
                )}
              </button>
            );
          })}
          {ready && preference === "system" && (
            <p className="px-2.5 pt-1 pb-1.5 text-[11px] text-[var(--muted)]">
              Currently {THEME_LABEL[theme]} on this device.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
