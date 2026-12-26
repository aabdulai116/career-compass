"use client";

import { Loader2, MailCheck } from "lucide-react";
import { useState, type FormEvent, type JSX } from "react";
import { PASSWORD_MIN, checkPassword } from "@/lib/password-rules";
import { normalizeDisplayName } from "@/lib/profile";

export type Mode = "sign-in" | "sign-up" | "forgot";

const field =
  "w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm placeholder:text-[var(--muted)]";

const primary =
  "inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50";

const errorOf = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => null);
  return body !== null && typeof body === "object" && "error" in body
    ? String((body as { error: unknown }).error)
    : `That did not work (${response.status}).`;
};

/**
 * Email and password, in the three shapes it comes in.
 *
 * One component rather than three because they share every field and every
 * failure path; the differences are which fields show and where the request
 * goes.
 */
export function PasswordForms({
  mode,
  onMode,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
}): JSX.Element {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const problems = checkPassword(password, email);
  // Sign-in must not apply the strength rules: an old password that no
  // longer satisfies them is still that account's password.
  const ready =
    mode === "forgot"
      ? emailOk
      : mode === "sign-in"
        ? emailOk && password !== ""
        : emailOk &&
          problems.length === 0 &&
          normalizeDisplayName(name) !== null;

  const go = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!ready || busy) return;

    setBusy(true);
    setError(null);
    try {
      if (mode === "forgot") {
        const response = await fetch("/api/account/reset", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });
        if (!response.ok) {
          setError(await errorOf(response));
          return;
        }
        setSent(true);
        return;
      }

      const response = await fetch(
        mode === "sign-in" ? "/api/account/signin" : "/api/account/signup",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: email.trim(),
            password,
            ...(mode === "sign-up" ? { name } : {}),
          }),
        },
      );

      if (!response.ok) {
        setError(await errorOf(response));
        return;
      }

      // A full load rather than a router push: the session cookie was set by
      // the response, and the header, the session provider and the sync all
      // read it when they mount. An absolute URL, because Next's lint rule
      // reads a bare path here as a routing mistake.
      window.location.assign(new URL("/account", window.location.origin));
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-lg border border-[var(--positive)] bg-[var(--surface-raised)] p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <MailCheck className="size-4 text-[var(--positive)]" aria-hidden />
          Check your email
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
          If {email.trim()} has an account, a link to choose a new password is
          on its way. It expires in an hour.
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false);
            onMode("sign-in");
          }}
          className="mt-2 text-xs text-[var(--accent)] hover:underline"
        >
          Back to signing in
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void go(event)} className="space-y-2">
      {mode === "sign-up" && (
        <>
          <label htmlFor="signup-name" className="sr-only">
            Your name
          </label>
          <input
            id="signup-name"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={field}
          />
        </>
      )}

      <label htmlFor="credentials-email" className="sr-only">
        Email address
      </label>
      <input
        id="credentials-email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className={field}
      />

      {mode !== "forgot" && (
        <>
          <label htmlFor="credentials-password" className="sr-only">
            Password
          </label>
          <input
            id="credentials-password"
            type="password"
            autoComplete={
              mode === "sign-up" ? "new-password" : "current-password"
            }
            placeholder="Password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={field}
          />
        </>
      )}

      {/* Only while choosing a password. Listing the rules at someone who is
          typing one they already have is noise about a string that is not
          going to change. */}
      {mode === "sign-up" && password !== "" && problems.length > 0 && (
        <ul className="space-y-0.5 text-xs text-[var(--muted)]">
          {problems.map((problem) => (
            <li key={problem.code}>{problem.message}</li>
          ))}
        </ul>
      )}
      {mode === "sign-up" && password === "" && (
        <p className="text-xs text-[var(--muted)]">
          At least {PASSWORD_MIN} characters. Length is what makes a password
          hard to guess, so a short phrase beats a short scramble.
        </p>
      )}

      <button type="submit" disabled={!ready || busy} className={primary}>
        {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
        {mode === "sign-in"
          ? "Sign in"
          : mode === "sign-up"
            ? "Create account"
            : "Email me a reset link"}
      </button>

      {error !== null && (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
        {mode === "sign-in" ? (
          <>
            <button
              type="button"
              onClick={() => onMode("sign-up")}
              className="text-[var(--accent)] hover:underline"
            >
              Create an account
            </button>
            <button
              type="button"
              onClick={() => onMode("forgot")}
              className="text-[var(--muted)] hover:text-[var(--foreground)]"
            >
              Forgot password?
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onMode("sign-in")}
            className="text-[var(--accent)] hover:underline"
          >
            Back to signing in
          </button>
        )}
      </div>
    </form>
  );
}
