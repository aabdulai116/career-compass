"use client";

import { signIn } from "next-auth/react";
import { Loader2, MailCheck } from "lucide-react";
import { useState, type FormEvent, type JSX } from "react";

/** The provider id Auth.js gives the Nodemailer provider. */
export const EMAIL_PROVIDER = "nodemailer";

/**
 * Deliberately permissive: something, an @, something with a dot. A stricter
 * pattern rejects addresses that are perfectly valid, and the real check is
 * whether the link arrives - which only the inbox's owner can pass.
 */
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sign in with a link sent to an email address.
 *
 * The success state says "if that address has an inbox" rather than "sent",
 * because the honest alternative leaks whether a given address is in use to
 * anyone who types one in.
 */
export function EmailSignInForm(): JSX.Element {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const valid = LOOKS_LIKE_EMAIL.test(email.trim());

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!valid || state === "sending") return;

    setState("sending");
    setError(null);
    try {
      const result = await signIn(EMAIL_PROVIDER, {
        email: email.trim(),
        redirect: false,
        callbackUrl: "/account",
      });
      if (result?.error) {
        setState("idle");
        setError(
          "The email could not be sent. Try again in a few minutes, or use Google above.",
        );
        return;
      }
      setState("sent");
    } catch {
      setState("idle");
      setError("Could not reach the server. Check your connection.");
    }
  };

  if (state === "sent") {
    return (
      <div className="rounded-lg border border-[var(--positive)] bg-[var(--surface-raised)] p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <MailCheck className="size-4 text-[var(--positive)]" aria-hidden />
          Check your email
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
          If {email.trim()} has an inbox, a sign-in link is on its way. It works
          once and expires in 24 hours. Look in spam if it is not there in a
          minute.
        </p>
        <button
          type="button"
          onClick={() => {
            setState("idle");
            setEmail("");
          }}
          className="mt-2 text-xs text-[var(--accent)] hover:underline"
        >
          Use a different address
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-2">
      <label htmlFor="email" className="sr-only">
        Email address
      </label>
      <input
        id="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm placeholder:text-[var(--muted)]"
      />
      <button
        type="submit"
        disabled={!valid || state === "sending"}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--border)] disabled:opacity-50"
      >
        {state === "sending" && (
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
        )}
        Email me a sign-in link
      </button>
      {error !== null && (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}
    </form>
  );
}
