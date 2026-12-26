"use client";

import { KeyRound, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent, type JSX } from "react";
import { PASSWORD_MIN, checkPassword } from "@/lib/password-rules";

/**
 * Adding or changing a password from the profile.
 *
 * Someone who signed up with Google has no password; this is where they get
 * one without being signed out or sent an email. The card words itself from
 * what the account actually has, rather than assuming either case.
 */
export function PasswordCard({ email }: { email: string | null }): JSX.Element {
  const [has, setHas] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let live = true;
    void fetch("/api/account/password")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (!live) return;
        if (body !== null && typeof body === "object" && "hasPassword" in body) {
          setHas(Boolean((body as { hasPassword: unknown }).hasPassword));
        }
      })
      .catch(() => {
        // The card simply stays in its loading wording; a failure here is
        // not worth an error message about something nobody asked for yet.
      });
    return () => {
      live = false;
    };
  }, []);

  const problems = checkPassword(password, email ?? undefined);
  const ready =
    problems.length === 0 && (has === false || current !== "") && !busy;

  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!ready) return;

    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/account/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          password,
          ...(has === true ? { current } : {}),
        }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        setError(
          body !== null && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : "That did not work.",
        );
        return;
      }
      setHas(true);
      setOpen(false);
      setDone(true);
      setPassword("");
      setCurrent("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  };

  const field =
    "w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm placeholder:text-[var(--muted)]";

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="size-4 text-[var(--muted)]" aria-hidden />
        Password
      </h2>

      <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
        {has === null
          ? "Checking…"
          : has
            ? "This account has a password. You can also sign in with a link sent to your email, or with Google."
            : "This account has no password — you sign in with Google or with a link sent to your email. Adding one is optional."}
      </p>

      {done && (
        <p className="mt-2 text-xs text-[var(--positive)]">
          Saved. Every other device has been signed out.
        </p>
      )}

      {!open && has !== null && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setDone(false);
          }}
          className="mt-3 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--surface-raised)]"
        >
          {has ? "Change password" : "Add a password"}
        </button>
      )}

      {open && (
        <form onSubmit={(event) => void save(event)} className="mt-3 space-y-2">
          {has === true && (
            <>
              <label htmlFor="current-password" className="sr-only">
                Current password
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                placeholder="Current password"
                value={current}
                onChange={(event) => setCurrent(event.target.value)}
                className={field}
              />
            </>
          )}

          <label htmlFor="new-password" className="sr-only">
            New password
          </label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            placeholder={`New password, at least ${PASSWORD_MIN} characters`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={field}
          />

          {password !== "" && problems.length > 0 && (
            <ul className="space-y-0.5 text-xs text-[var(--muted)]">
              {problems.map((problem) => (
                <li key={problem.code}>{problem.message}</li>
              ))}
            </ul>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!ready}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
            >
              {busy && <Loader2 className="size-3 animate-spin" aria-hidden />}
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setError(null);
                setPassword("");
                setCurrent("");
              }}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>

          {error !== null && (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {error}
            </p>
          )}

          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Saving signs out every other device.
          </p>
        </form>
      )}
    </section>
  );
}
