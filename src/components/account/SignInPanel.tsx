"use client";

import Link from "next/link";
import { signIn } from "next-auth/react";
import { AlertTriangle, Compass, ShieldCheck } from "lucide-react";
import type { JSX } from "react";
import {
  EMAIL_PROVIDER,
  EmailSignInForm,
} from "@/components/account/EmailSignInForm";

const PROVIDER_LABEL: Record<string, string> = {
  google: "Continue with Google",
  "microsoft-entra-id": "Continue with Microsoft",
};

/**
 * The sign-in page, in the shape people expect one: a narrow card in the
 * middle of the page, the product's name above it, the ways in below.
 *
 * There is an email box but deliberately no password one. Nothing here checks
 * a password, so a box asking for one would be a lie that costs a stranger a
 * real attempt and their real password before it fails - worse than not
 * offering it. The email route proves the same thing a password does, badly:
 * that you can read the inbox you claimed. See the note in auth.ts.
 */
export function SignInPanel({
  providers,
  records,
}: {
  providers: string[];
  records: number | null;
}): JSX.Element {
  // The email provider is a form, not a button, so it is drawn separately
  // from the one-click providers rather than appearing as "Continue with
  // nodemailer".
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
            {/* The email field leads when it exists, because typing an
                address is what people reach for on a sign-in page and a
                provider button is the shortcut past it. With no mail server
                configured there is nothing to lead with, so the provider
                buttons stay primary rather than leaving an empty card. */}
            {email && <EmailSignInForm />}

            {email && oauth.length > 0 && (
              <div className="flex items-center gap-3 py-0.5">
                <span className="h-px flex-1 bg-[var(--border)]" />
                <span className="text-[11px] tracking-wide text-[var(--muted)] uppercase">
                  or
                </span>
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>
            )}

            {oauth.map((provider) => (
              <button
                key={provider}
                type="button"
                onClick={() =>
                  void signIn(provider, { callbackUrl: "/account" })
                }
                className={
                  email
                    ? "w-full rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--border)]"
                    : "w-full rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90"
                }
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
                There is no password to create or forget. You sign in with an
                account you already have
                {email ? ", or with a link sent to your email" : ""}, so this
                site never holds a password for anyone to steal.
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
