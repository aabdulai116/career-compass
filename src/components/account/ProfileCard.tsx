"use client";

import { signOut, useSession } from "next-auth/react";
import { Check, Loader2, LogOut, Pencil, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type JSX } from "react";
import { DISPLAY_NAME_MAX, initialsFor, normalizeDisplayName } from "@/lib/profile";

interface Profile {
  createdAt: string | null;
}

/**
 * Who you are, at the top of the account page.
 *
 * The page used to open with a sync widget, which answers a question nobody
 * walks in with. A profile page should lead with the person and leave the
 * machinery below.
 *
 * The name is the one editable field. Email is not: it is the thing the
 * account is matched on at sign-in, so an email you can type here is an email
 * that stops matching the account you come back with.
 */
export function ProfileCard(): JSX.Element {
  const { data: session, update } = useSession();
  const user = session?.user;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const input = useRef<HTMLInputElement>(null);

  // "Member since" is the one fact here the session does not carry.
  useEffect(() => {
    let cancelled = false;
    void fetch("/api/account")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (cancelled || body === null || typeof body !== "object") return;
        const createdAt = (body as { createdAt?: unknown }).createdAt;
        setProfile({
          createdAt: typeof createdAt === "string" ? createdAt : null,
        });
      })
      .catch(() => {
        // The date is decoration. Failing to fetch it must not take the
        // rest of the profile down with it.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  const name = user?.name ?? null;
  const email = user?.email ?? null;
  const valid = normalizeDisplayName(draft) !== null;

  const onSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    const next = normalizeDisplayName(draft);
    if (next === null) return;

    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        setError(
          body !== null && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : `The name was not changed (${response.status}).`,
        );
        return;
      }
      // Without this the header keeps the old initials until a reload.
      await update();
      setEditing(false);
    } catch {
      setError("Could not reach the server, so the name is unchanged.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex items-start gap-4">
        <div
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-raised)] text-base font-semibold"
        >
          {initialsFor(name, email)}
        </div>

        <div className="min-w-0 flex-1">
          {editing ? (
            <form onSubmit={(event) => void onSubmit(event)} className="space-y-2">
              <label htmlFor="display-name" className="sr-only">
                Display name
              </label>
              <input
                id="display-name"
                ref={input}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={DISPLAY_NAME_MAX}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-sm"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={!valid || saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Check className="size-3.5" aria-hidden />
                  )}
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  <X className="size-3.5" aria-hidden />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-base font-semibold">
                {name ?? "No name set"}
              </p>
              <button
                type="button"
                onClick={() => {
                  setDraft(name ?? "");
                  setEditing(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
              >
                <Pencil className="size-3" aria-hidden />
                Edit
              </button>
            </div>
          )}

          <p className="mt-0.5 truncate text-sm text-[var(--muted)]">{email}</p>

          {profile?.createdAt != null && (
            <p className="mt-1 text-xs text-[var(--muted)]">
              Member since{" "}
              {new Date(profile.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          )}

          {error !== null && (
            <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
              {error}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: "/" })}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <LogOut className="size-3.5" aria-hidden />
          Sign out
        </button>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-[var(--muted)]">
        Your name and email come from the account you signed in with. Only the
        name can be changed here, and changing it does not affect that account.
      </p>
    </section>
  );
}
