"use client";

import { Loader2 } from "lucide-react";
import { useState, type FormEvent, type JSX } from "react";
import { PASSWORD_MIN, checkPassword } from "@/lib/password-rules";

/**
 * The form a reset link lands on.
 *
 * The token is never shown and never put in a field: it arrives in the URL
 * and goes straight back to the server.
 */
export function ResetForm({
  email,
  token,
}: {
  email: string;
  token: string;
}): JSX.Element {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const problems = checkPassword(password, email);
  const matches = password === confirm;
  const ready = problems.length === 0 && matches && confirm !== "";

  const go = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!ready || busy) return;

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/account/reset", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, token, password }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        setError(
          body !== null && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : "That did not work. Ask for a new link.",
        );
        return;
      }
      // Signed in already: the route started a session, so there is no
      // reason to make somebody type the password they just chose.
      window.location.assign(new URL("/account", window.location.origin));
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  const field =
    "w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2.5 text-sm placeholder:text-[var(--muted)]";

  return (
    <form onSubmit={(event) => void go(event)} className="space-y-2">
      <p className="pb-1 text-xs text-[var(--muted)]">
        For <span className="text-[var(--foreground)]">{email}</span>
      </p>

      <label htmlFor="reset-password" className="sr-only">
        New password
      </label>
      <input
        id="reset-password"
        type="password"
        autoComplete="new-password"
        placeholder={`New password, at least ${PASSWORD_MIN} characters`}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        className={field}
      />

      <label htmlFor="reset-confirm" className="sr-only">
        Repeat the new password
      </label>
      <input
        id="reset-confirm"
        type="password"
        autoComplete="new-password"
        placeholder="Type it again"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        className={field}
      />

      {password !== "" && problems.length > 0 && (
        <ul className="space-y-0.5 text-xs text-[var(--muted)]">
          {problems.map((problem) => (
            <li key={problem.code}>{problem.message}</li>
          ))}
        </ul>
      )}
      {confirm !== "" && !matches && (
        <p className="text-xs text-[var(--danger)]">
          The two do not match.
        </p>
      )}

      <button
        type="submit"
        disabled={!ready || busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
        Set the new password
      </button>

      {error !== null && (
        <p role="alert" className="text-xs text-[var(--danger)]">
          {error}
        </p>
      )}

      <p className="pt-1 text-xs leading-relaxed text-[var(--muted)]">
        Setting a new password signs out every other device.
      </p>
    </form>
  );
}
