import type { StateCreator, StoreMutatorIdentifier } from "zustand";

/**
 * Zustand middleware that timestamps the records a change actually touched.
 *
 * Sync resolves conflicts per record with last-write-wins, which needs an
 * updatedAt on every record. Writing that into all eighteen mutations would
 * mean eighteen chances to forget one, and a record that silently never
 * updates its timestamp is a record that silently loses to a stale device.
 *
 * So it happens in one place. Every reducer builds a fresh object for the
 * entry it changes and leaves the others by reference, so reference inequality
 * is exactly "this record was touched" - no deep comparison required, and
 * nothing to keep in step as mutations are added.
 *
 * The same pass records deletions. A key that was in the map before and is
 * gone after is a removed record, and that is the only place it can be seen -
 * the reducer that deleted it leaves nothing behind to notice. Putting it here
 * means the six reducers that delete things did not have to learn about
 * tombstones at all, for the same reason the timestamps live here.
 *
 * Wholesale replacements must opt out with SKIP_STAMP. Adopting a synced or
 * imported document hands over entirely new objects, so every record would
 * look touched and be restamped - which would make the device that just
 * synced win every future merge, and make the next sync rewrite every row.
 * That is the opposite of what the timestamps are for.
 */

/** Marks a state update as "these timestamps are already correct". */
export const SKIP_STAMP = "__skipStamp" as const;

type Stamped = { updatedAt?: string };
type RecordMap = Record<string, Stamped | undefined>;

/** The maps whose entries carry a timestamp. */
const TRACKED = [
  "skills",
  "course",
  "problems",
  "companies",
  "applications",
  "opportunities",
] as const;

export const stampChanged = <T extends object>(
  previous: T,
  next: T,
  now: string,
): T => {
  let result = next;

  const prev = previous as Record<string, unknown>;
  const now_ = next as Record<string, unknown>;

  // "collection:id" keys for records this update deleted, and for ones it
  // brought back, which release a tombstone they are newer than anyway.
  const removed: string[] = [];
  const restored: string[] = [];
  const tombstones = prev.deletions as Record<string, string> | undefined;

  TRACKED.forEach((key) => {
    const before = prev[key] as RecordMap | undefined;
    const after = now_[key] as RecordMap | undefined;
    if (after === undefined || before === after) return;

    let changed: RecordMap | null = null;
    Object.keys(after).forEach((id) => {
      const entry = after[id];
      if (entry === undefined) return;
      if (tombstones?.[`${key}:${id}`] !== undefined) restored.push(`${key}:${id}`);
      // Same object reference means this reducer did not touch it.
      if (before?.[id] === entry) return;
      changed ??= { ...after };
      changed[id] = { ...entry, updatedAt: now };
    });

    // Gone from the map: the one signal a delete leaves behind.
    Object.keys(before ?? {}).forEach((id) => {
      if (after[id] === undefined) removed.push(`${key}:${id}`);
    });

    if (changed !== null) {
      result = result === next ? { ...next } : result;
      (result as Record<string, unknown>)[key] = changed;
    }
  });

  // Deletions seen in this update, and records that came back.
  if (removed.length > 0 || restored.length > 0) {
    const before = (prev.deletions as Record<string, string> | undefined) ?? {};
    const after: Record<string, string> = { ...before };
    restored.forEach((key) => {
      delete after[key];
    });
    removed.forEach((key) => {
      after[key] = now;
    });
    result = result === next ? { ...next } : result;
    (result as Record<string, unknown>).deletions = after;
  }

  // Settings is one object rather than a map of records.
  const beforeSettings = prev.settings;
  const afterSettings = now_.settings;
  if (
    afterSettings !== undefined &&
    beforeSettings !== afterSettings &&
    typeof afterSettings === "object" &&
    afterSettings !== null
  ) {
    result = result === next ? { ...next } : result;
    (result as Record<string, unknown>).settings = {
      ...(afterSettings as object),
      updatedAt: now,
    };
  }

  return result;
};

type Stamp = <
  T extends object,
  Mps extends [StoreMutatorIdentifier, unknown][] = [],
  Mcs extends [StoreMutatorIdentifier, unknown][] = [],
>(
  initializer: StateCreator<T, Mps, Mcs>,
) => StateCreator<T, Mps, Mcs>;

type StampImpl = <T extends object>(
  initializer: StateCreator<T, [], []>,
) => StateCreator<T, [], []>;

const impl: StampImpl = (initializer) => (set, get, store) => {
  const stampedSet: typeof set = (partial, replace) => {
    const previous = get();
    const update =
      typeof partial === "function"
        ? (partial as (state: ReturnType<typeof get>) => object)(previous)
        : partial;

    // A replace wipes the state rather than editing records; nothing to stamp.
    if (replace === true || update === null || update === undefined) {
      (set as (p: unknown, r?: boolean) => void)(update, replace);
      return;
    }

    // An adopted document already carries the right timestamps.
    if (
      typeof update === "object" &&
      (update as Record<string, unknown>)[SKIP_STAMP] === true
    ) {
      const { [SKIP_STAMP]: _skip, ...rest } = update as Record<string, unknown>;
      void _skip;
      (set as (p: unknown, r?: boolean) => void)(rest, replace);
      return;
    }

    const merged = { ...previous, ...(update as object) };
    const stamped = stampChanged(previous, merged, new Date().toISOString());
    (set as (p: unknown, r?: boolean) => void)(stamped, replace);
  };

  return initializer(stampedSet, get, store);
};

export const stamp = impl as unknown as Stamp;
