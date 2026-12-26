"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { AlertTriangle, Compass } from "lucide-react";
import { useState, type JSX } from "react";
import {
  EMAIL_PROVIDER,
  EmailSignInForm,
} from "@/components/account/EmailSignInForm";
import { PasswordForms, type Mode } from "@/components/account/PasswordForms";

const PROVIDER_LABEL: Record<string, string> = {
  google: "Continue with Google",
  "microsoft-entra-id": "Continue with Microsoft",
};

const HEADING: Record<Mode, string> = {
  "sign-in": "Sign in to CareerCompass",
  "sign-up": "Create your account",
  forgot: "Forgotten your password?",
};

const BLURB: Record<Mode, string> = {
  "sign-in":
    "To keep your progress somewhere that survives a cleared cache, a new laptop, or your phone.",
  "sign-up":
    "Everything works without one. An account is what moves your progress off this browser.",
  forgot:
    "Tell us the address on the account and we will send a link to choose a new password.",
};

/**
 * The sign-in page.
 *
 * Three ways in, in the order people reach for them: a password, a link to
 * your inbox, then the provider buttons. They all end at the same account -
 * one address is one person, however they chose to prove it this time.
 */
export function SignInPanel({
  providers,
  records,
}: {
  providers: string[];
  records: number | null;
}): JSX.Element {
  const [mode, setMode] = useState<Mode>("sign-in");

  const oauth = providers.filter((provider) => provider !== EMAIL_PROVIDER);
  const email = providers.includes(EMAIL_PROVIDER);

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
          {HEADING[mode]}
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
          {BLURB[mode]}
        </p>
      </div>

      {providers.length === 0 ? (
        <section className="rounded-xl border border-[var(--warning)] bg-[var(--surface)] p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle
              className="size-4 text-[var(--warning)]"
              aria-hidden
            />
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
            <PasswordForms mode={mode} onMode={setMode} />

            {/* The other ways in are for signing in, not for the middle of
                choosing a password or asking for a reset. */}
            {mode === "sign-in" && (email || oauth.length > 0) && (
              <>
                <div className="flex items-center gap-3 py-0.5">
                  <span className="h-px flex-1 bg-[var(--border)]" />
                  <span className="text-[11px] tracking-wide text-[var(--muted)] uppercase">
                    or
                  </span>
                  <span className="h-px flex-1 bg-[var(--border)]" />
                </div>

                {email && <EmailSignInForm />}

                {oauth.map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    onClick={() =>
                      void signIn(provider, { callbackUrl: "/account" })
                    }
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--border)]"
                  >
                    {PROVIDER_LABEL[provider] ?? `Continue with ${provider}`}
                  </button>
                ))}
              </>
            )}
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
