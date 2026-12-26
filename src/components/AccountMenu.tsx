"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { LogIn, LogOut, Settings as SettingsIcon, UserRound } from "lucide-react";
import { useCallback, useRef, useState, type JSX } from "react";
import { useMenuDismiss } from "@/components/useMenuDismiss";
import { initialsFor } from "@/lib/profile";

/**
 * The account menu behind the avatar, which is the shape people already know
 * from every other site: who you are at the top, the two pages that are about
 * you rather than the work, and the way out.
 *
 * It is initials rather than the provider's photo on purpose. The content
 * policy in next.config.ts allows images from 'self' and data: only, so a
 * googleusercontent.com avatar would be blocked and render as a broken image;
 * widening img-src to let one decorative picture through is a poor trade.
 * Initials also do not leak who you are to anyone glancing at the screen.
 */
export function AccountMenu(): JSX.Element {
  const { data: session, status } = useSession();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useMenuDismiss(open, root, close);

  const user = session?.user;
  const signedIn = status === "authenticated" && Boolean(user);

  // Signed out, this is one link rather than a menu: a dropdown whose only
  // item is "Sign in" is a button wearing a costume.
  if (!signedIn) {
    return (
      <Link
        href="/account"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-[var(--muted)] transition-colors hover:text-[var(--foreground)] lg:px-3"
      >
        <LogIn className="size-4 shrink-0" aria-hidden />
        <span className="sr-only lg:not-sr-only">Sign in</span>
      </Link>
    );
  }

  const name = user?.name ?? null;
  const email = user?.email ?? null;

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account: ${name ?? email ?? "signed in"}`}
        onClick={() => setOpen((was) => !was)}
        className="flex size-8 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors"
        style={{
          borderColor: open ? "var(--accent)" : "var(--border)",
          background: open
            ? "color-mix(in oklab, var(--accent) 12%, transparent)"
            : "var(--surface-raised)",
        }}
      >
        <span aria-hidden>{initialsFor(name, email)}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 z-50 mt-1 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg"
        >
          <div className="border-b border-[var(--border)] px-2.5 pt-2 pb-2.5">
            {name !== null && (
              <p className="truncate text-sm font-medium">{name}</p>
            )}
            {email !== null && (
              <p className="truncate text-xs text-[var(--muted)]">{email}</p>
            )}
          </div>

          <Link
            href="/account"
            role="menuitem"
            onClick={close}
            className="mt-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-[var(--surface-raised)]"
          >
            <UserRound className="size-4 text-[var(--muted)]" aria-hidden />
            Your profile
          </Link>

          <Link
            href="/settings"
            role="menuitem"
            onClick={close}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-[var(--surface-raised)]"
          >
            <SettingsIcon className="size-4 text-[var(--muted)]" aria-hidden />
            Settings
          </Link>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              void signOut({ callbackUrl: "/" });
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-raised)]"
          >
            <LogOut className="size-4 text-[var(--muted)]" aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
