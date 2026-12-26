"use client";

import { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { progressSize } from "@/lib/sync";
import { PasswordCard } from "@/components/account/PasswordCard";
import { ProfileCard } from "@/components/account/ProfileCard";
import { SignInPanel } from "@/components/account/SignInPanel";
import { useProgress } from "@/store/progress";
import { useHydrateProgress } from "@/store/useHydrateProgress";
import { useSync } from "@/store/useSync";


export function AccountPanel({ providers }: { providers: string[] }) {
  const { data: session, status } = useSession();
  const ready = useHydrateProgress();
  const exportState = useProgress((s) => s.exportState);
  const { phase, lastSyncedAt, error, syncNow } = useSync();
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const signedIn = status === "authenticated" && Boolean(session?.user);
  const size = ready ? progressSize(exportState()) : null;

  /**
   * A failed delete used to say nothing at all. The request came back 500 or
   * 429, response.ok was false, the spinner stopped, and the panel looked
   * exactly as it had before - so the reasonable reading was that the account
   * had gone, on the one request where being wrong about that matters.
   */
  const onDelete = async (): Promise<void> => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const response = await fetch("/api/account", { method: "DELETE" });
      if (response.ok) {
        await signOut({ callbackUrl: "/" });
        return;
      }
      const body: unknown = await response.json().catch(() => null);
      setDeleteError(
        body !== null && typeof body === "object" && "error" in body
          ? String((body as { error: unknown }).error)
          : `The account was not deleted (${response.status}). Nothing has changed.`,
      );
    } catch {
      // Never reached the server, so nothing was deleted either.
      setDeleteError(
        "Could not reach the server, so nothing was deleted. Check your connection and try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  // Signed out, this page is a sign-in page and nothing else, so it gets its
  // own narrow centred layout rather than the two-column header the profile
  // uses. A session beats "no providers": if a provider's credentials are
  // ever rotated away, the people already signed in must keep their sync
  // controls and their delete button.
  if (!signedIn) {
    return (
      <SignInPanel providers={providers} records={size?.total ?? null} />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-5 py-6">
      <header>
        <p className="font-mono text-[11px] tracking-widest text-[var(--muted)] uppercase">
          Account
        </p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">
          Your profile
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Your progress is on this account now, so it follows you to a new
          laptop or your phone.
        </p>
      </header>

      {/* Signed in wins over "no providers". A session is an account, and if a
          provider's credentials are ever rotated or removed, the people
          already signed in must keep their sync controls and their delete
          button rather than being told accounts do not exist. */}
      <ProfileCard />
      <PasswordCard email={session?.user?.email ?? null} />

          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                {phase === "syncing" ? (
                  <Loader2 className="size-4 animate-spin text-[var(--accent)]" aria-hidden />
                ) : phase === "error" ? (
                  <CloudOff className="size-4 text-[var(--danger)]" aria-hidden />
                ) : (
                  <Cloud className="size-4 text-[var(--positive)]" aria-hidden />
                )}
                {phase === "syncing"
                  ? "Syncing…"
                  : phase === "error"
                    ? "Sync failed"
                    : "Synced"}
              </h2>
              <button
                type="button"
                onClick={syncNow}
                disabled={phase === "syncing"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-raised)] px-3 py-1.5 text-xs hover:bg-[var(--border)] disabled:opacity-50"
              >
                <RefreshCw className="size-3.5" aria-hidden />
                Sync now
              </button>
            </div>

            {error !== null && (
              <p role="alert" className="mt-2 text-xs text-[var(--danger)]">
                {error}
              </p>
            )}

            <p className="mt-2 text-xs text-[var(--muted)]">
              {lastSyncedAt === null
                ? "Not synced yet in this session."
                : `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}.`}{" "}
              Changes are pushed a few seconds after you stop typing.
            </p>

            {/* One row per collection, from the same list progressSize
                counts. The labels used to be written out here as well, which
                made this a third place to forget to add something to. */}
            {size !== null && (
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-4">
                {size.counts.map(({ key, label, count }) => (
                  <div key={key}>
                    <dt className="text-[var(--muted)]">{label}</dt>
                    <dd className="font-mono tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="rounded-xl border border-[var(--danger)] bg-[var(--surface)] p-5">
            <h2 className="text-sm font-semibold">Delete your account</h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
              Removes the account and every record attached to it — skills,
              course days, problems, verdicts and applications. It cannot be
              undone, and the copy in this browser is not touched.
            </p>
            {confirmDelete ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onDelete()}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--danger)] px-3 py-1.5 text-xs font-medium text-[var(--on-accent)] disabled:opacity-50"
                >
                  {deleting ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Check className="size-3.5" aria-hidden />
                  )}
                  Yes, delete everything
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(false);
                    setDeleteError(null);
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs text-[var(--muted)] hover:text-[var(--foreground)]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-xs text-[var(--danger)]"
              >
                <Trash2 className="size-3.5" aria-hidden />
                Delete account
              </button>
            )}
            {deleteError !== null && (
              <p
                role="alert"
                className="mt-3 flex items-start gap-1.5 text-xs text-[var(--danger)]"
              >
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {deleteError}
              </p>
            )}
          </section>
    </div>
  );
}
