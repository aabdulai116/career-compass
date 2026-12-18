"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useProgress } from "@/store/progress";
import { DOCUMENT_KEYS } from "@/lib/progress-state";
import { coalesce } from "@/lib/coalesce";
import { useHydrateProgress } from "@/store/useHydrateProgress";
import type { ProgressState } from "@/lib/types";

export type SyncPhase = "local" | "idle" | "syncing" | "synced" | "error";

export interface SyncStatus {
  phase: SyncPhase;
  lastSyncedAt: string | null;
  error: string | null;
  /** Push now, regardless of the debounce. */
  syncNow: () => void;
}

/** How long after the last edit to push. Long enough to batch a burst. */
const DEBOUNCE_MS = 4000;

/**
 * "Has anything worth pushing changed?"
 *
 * Built from DOCUMENT_KEYS rather than a list written out here. The list
 * written out here had every field but opportunities, which arrived later and
 * was added to the store and the export but not to this comparison - so
 * marking an opportunity applied looked like no change at all and never
 * reached the server. Anything whose only edit was an opportunity sat in this
 * browser until some other edit happened to push it.
 */
export const snapshot = (state: ProgressState): string =>
  JSON.stringify(DOCUMENT_KEYS.map((key) => state[key]));

/**
 * Keeps this browser and the account in step.
 *
 * Local storage stays the source of truth while you work, so the app never
 * waits on the network to record a solved problem. Sync is a background push
 * of the whole document; the server merges and returns the result, which this
 * adopts. One endpoint, one round trip, and no negotiation.
 *
 * Signed out, it does nothing at all - the app works exactly as it did before
 * accounts existed, which is what a first-year clicking a shared link gets.
 */
export const useSync = (): SyncStatus => {
  const { data: session, status } = useSession();
  const hydrated = useHydrateProgress();
  const exportState = useProgress((s) => s.exportState);
  const importState = useProgress((s) => s.importState);

  const [syncPhase, setPhase] = useState<SyncPhase>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // What was last agreed with the server. Adopting a response sets this, so
  // adopting it does not itself look like a change worth pushing back.
  const agreed = useRef<string | null>(null);
  const timer = useRef<number | null>(null);

  const signedIn = status === "authenticated" && Boolean(session?.user);

  /** One round trip. Returns false if it failed, so the caller can stop. */
  const pushOnce = useCallback(async (): Promise<boolean> => {
    setPhase("syncing");
    setError(null);

    try {
      const state = exportState();
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(state),
      });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const message =
          body !== null && typeof body === "object" && "error" in body
            ? String((body as { error: unknown }).error)
            : `Sync failed (${response.status})`;
        throw new Error(message);
      }

      const payload = (await response.json()) as {
        state: ProgressState;
        syncedAt: string;
      };
      const result = importState(payload.state);
      if (!result.ok) throw new Error(result.error);

      agreed.current = snapshot(payload.state);
      setLastSyncedAt(payload.syncedAt);
      setPhase("synced");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setPhase("error");
      return false;
    }
  }, [exportState, importState]);

  // The coalesced runner is made once and kept, because the whole point of it
  // is the state it holds between calls. What it calls has to stay current,
  // so it goes through refs rather than being captured.
  const latest = useRef({ pushOnce, exportState, signedIn });
  useEffect(() => {
    latest.current = { pushOnce, exportState, signedIn };
  }, [pushOnce, exportState, signedIn]);

  const runner = useRef<(() => Promise<void>) | null>(null);
  runner.current ??= coalesce(
    () => latest.current.pushOnce(),
    // Only go again if there is still something the last response did not
    // carry. Without this check an adopted merge could push itself back.
    () => snapshot(latest.current.exportState()) !== agreed.current,
  );

  const push = useCallback(async (): Promise<void> => {
    if (!latest.current.signedIn) return;
    await runner.current?.();
  }, []);

  // First sync after signing in: sends whatever this browser already has, so
  // work done before making an account is adopted rather than lost.
  useEffect(() => {
    if (!signedIn || !hydrated || agreed.current !== null) return;
    void push();
  }, [signedIn, hydrated, push]);

  // Afterwards, push a while after the last edit.
  useEffect(() => {
    if (!signedIn || !hydrated) return;

    const unsubscribe = useProgress.subscribe((state) => {
      const current = snapshot(state);
      if (agreed.current === null || current === agreed.current) return;
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void push(), DEBOUNCE_MS);
    });

    return () => {
      unsubscribe();
      // A timer left running would fire into a hook that is gone.
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    };
  }, [signedIn, hydrated, push]);

  // Signing out forgets what was agreed, so signing back in - possibly as
  // someone else - starts from a clean first sync. A ref, not state: the
  // phase is derived below rather than stored, so there is nothing to reset.
  useEffect(() => {
    if (!signedIn) agreed.current = null;
  }, [signedIn]);

  const syncNow = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    void push();
  }, [push]);

  return {
    // Signed out there is nothing to sync, so that is the whole answer and
    // it does not need to be kept in state.
    phase: signedIn ? syncPhase : "local",
    lastSyncedAt,
    error,
    syncNow,
  };
};
