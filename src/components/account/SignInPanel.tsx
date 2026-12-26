"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { AlertTriangle, Compass, ShieldCheck } from "lucide-react";
import type { JSX } from "react";

const PROVIDER_LABEL: Record<string, string> = {
  google: "Continue with Google",
  "microsoft-entra-id": "Continue with Microsoft",
};

/**
 * The sign-in page, in the shape people expect one: a narrow card in the
 * middle of the page, the product's name above it, the ways in below.
 *
 * There is deliberately no email and password pair. Nothing here checks a
 * password, so a box asking for one would be a lie that costs a stranger a
 * real attempt and their real password before it fails - worse than not
 * offering it. See the note in auth.ts for why the app has none.
 */
export function SignInPanel({
  providers,
  records,
}: {
  providers: string[];
  records: number | null;
}): JSX.Element {
  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-5 py-10">
      <div className="mb-6 text-center">
        <div
          aria-hidden
          className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-raised)]"
        >
          <Compass className="size-5 text-[var(--accent)]" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">
          Sign in to CareerCompass
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          To keep your progress somewhere that survives a cleared cache, a new
          laptop, or your phone.
        </p>
      </div>

      {providers.length === 0 ? (
        <section className="rounded-xl border border-[var(--warning)] bg-[var(--surface)] p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle className="size-4 text-[var(--warning)]" aria-hidden />
            Accounts are not switched on
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
            No sign-in provider is configured, so this deployment is
            browser-only. That is a working mode, not a broken one — nothing
            else on the site needs an account. See{" "}
            <code className="font-mono">docs/SETUP.md</code> for how to turn
            accounts on.
          </p>
        </section>
      ) : (
        <>
          <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            {providers.map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() => void signIn(provider, { callbackUrl: "/account" })}
                className="w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
              >
                {PROVIDER_LABEL[provider] ?? `Continue with ${provider}`}
              </button>
            ))}

            {/* Where a password field would be. People arrive expecting one,
                so the absence is explained rather than left as a gap. */}
            <p className="flex items-start gap-2 pt-1.5 text-xs leading-relaxed text-[var(--muted)]">
              <ShieldCheck
                className="mt-0.5 size-3.5 shrink-0 text-[var(--positive)]"
                aria-hidden
              />
              <span>
                There is no password to create or forget. Signing in uses an
                account you already have, so this site never holds one for
                anyone to steal.
              </span>
            </p>
          </div>

          <p className="mt-4 text-center text-xs text-[var(--muted)]">
            <Link href="/" className="text-[var(--accent)] hover:underline">
              Keep going without an account
            </Link>{" "}
            — everything works signed out.{" "}
            <Link href="/privacy" className="hover:underline">
              What gets stored
            </Link>
            .
          </p>

          {records !== null && records > 0 && (
            <p className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--muted)]">
              <span className="font-medium text-[var(--foreground)]">
                This browser already has {records} records.
              </span>{" "}
              They are not lost when you sign in. The first sync sends what is
              here and merges it with the account, so work done before making
              one is kept.
            </p>
          )}
        </>
      )}
    </div>
  );
}
