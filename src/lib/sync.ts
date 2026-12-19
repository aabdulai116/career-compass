import type { ProgressState } from "@/lib/types";

/**
 * Merging one person's progress across devices.
 *
 * The rule is last-write-wins per record, not per document. Whole-document
 * wins would mean opening the app on a phone and losing an evening's work from
 * a laptop, which is the kind of data loss that makes people stop trusting a
 * tool. Records are small and independent - one skill, one day, one problem -
 * so resolving them separately almost always keeps both sides' work.
 *
 * Timestamps come from the store's stamping middleware. A record with no
 * timestamp predates it, and loses to one that has a timestamp, because the
 * side that has been written to recently is the side that has been used.
 *
 * Deletions are facts with times too. Merging records alone can only ever take
 * the union of two devices, so clearing a problem on a laptop was undone by the
 * first phone to sync an older copy. A tombstone records when a record was
 * removed and is merged the same way, so the most recent thing that happened to
 * a record wins whether that was an edit or a delete.
 */

type Stamped = { updatedAt?: string };

/** Later timestamp wins; a stamped record beats an unstamped one. */
export const newer = <T extends Stamped>(local: T, remote: T): T => {
  const a = local.updatedAt ?? "";
  const b = remote.updatedAt ?? "";
  // Ties go to the server, so a device that merely re-reads cannot overwrite.
  return a > b ? local : remote;
};

export const mergeRecords = <T extends Stamped>(
  local: Record<string, T>,
  remote: Record<string, T>,
): Record<string, T> => {
  const merged: Record<string, T> = { ...remote };
  Object.entries(local).forEach(([key, value]) => {
    const other = remote[key];
    merged[key] = other === undefined ? value : newer(value, other);
  });
  return merged;
};

/**
 * Day logs are counters, not documents, and carry no timestamp. Taking the
 * larger of each side keeps the fuller record of a day that was worked on from
 * two places, and can never erase activity that happened.
 */
/* ------------------------------------------------------------- deletions */

/**
 * How long a tombstone is kept.
 *
 * It has to outlive the longest gap between a device's syncs, because a device
 * that has not seen the tombstone still holds the record and will offer it
 * back. Ninety days is far longer than a browser keeps this app's storage
 * unvisited, and short enough that the table does not grow forever. The
 * trade-off is real and worth stating: a device that has been offline for more
 * than ninety days can still resurrect a record it never learned was deleted.
 */
export const DELETION_TTL_DAYS = 90;

const time = (iso: string | undefined): number => {
  if (iso === undefined || iso === "") return 0;
  const at = new Date(iso).getTime();
  return Number.isNaN(at) ? 0 : at;
};

/** Both sides' tombstones; the later removal wins for a key in both. */
export const mergeDeletions = (
  local: Record<string, string>,
  remote: Record<string, string>,
): Record<string, string> => {
  const merged: Record<string, string> = { ...remote };
  Object.entries(local).forEach(([key, at]) => {
    const other = merged[key];
    if (other === undefined || time(at) > time(other)) merged[key] = at;
  });
  return merged;
};

/**
 * Drop the records a tombstone outranks.
 *
 * A record that was edited after it was deleted is a record that was put back
 * deliberately - on a second device, or on this one - so it stays and the
 * tombstone goes with it. Ties go to the deletion: an edit and a delete
 * recorded in the same millisecond is not a real scenario, and keeping the
 * delete is the safer of the two for the person who pressed it.
 */
export const applyDeletions = <T extends Stamped>(
  collection: string,
  records: Record<string, T>,
  deletions: Record<string, string>,
): { records: Record<string, T>; revived: string[] } => {
  const out: Record<string, T> = {};
  const revived: string[] = [];
  Object.entries(records).forEach(([id, value]) => {
    const key = `${collection}:${id}`;
    const removedAt = deletions[key];
    if (removedAt === undefined) {
      out[id] = value;
      return;
    }
    if (time(value.updatedAt) > time(removedAt)) {
      out[id] = value;
      revived.push(key);
    }
  });
  return { records: out, revived };
};

/** Tombstones past the TTL, and ones whose record came back, are let go. */
export const pruneDeletions = (
  deletions: Record<string, string>,
  revived: string[],
  now: Date = new Date(),
): Record<string, string> => {
  const cutoff = now.getTime() - DELETION_TTL_DAYS * 86_400_000;
  const gone = new Set(revived);
  const out: Record<string, string> = {};
  Object.entries(deletions).forEach(([key, at]) => {
    if (gone.has(key)) return;
    if (time(at) < cutoff) return;
    out[key] = at;
  });
  return out;
};

export const mergeDayLogs = (
  local: ProgressState["dayLogs"],
  remote: ProgressState["dayLogs"],
): ProgressState["dayLogs"] => {
  const merged: ProgressState["dayLogs"] = { ...remote };
  Object.entries(local).forEach(([date, entry]) => {
    const other = remote[date];
    merged[date] =
      other === undefined
        ? entry
        : {
            date,
            hours: Math.max(entry.hours, other.hours),
            resources: Math.max(entry.resources, other.resources),
          };
  });
  return merged;
};

/** Custom resources are an append-only list; union them by id. */
export const mergeCustomResources = (
  local: ProgressState["customResources"],
  remote: ProgressState["customResources"],
): ProgressState["customResources"] => {
  const byId = new Map(remote.map((entry) => [entry.id, entry]));
  local.forEach((entry) => {
    if (!byId.has(entry.id)) byId.set(entry.id, entry);
  });
  return [...byId.values()].sort((a, b) => a.addedAt.localeCompare(b.addedAt));
};

export const mergeProgress = (
  local: ProgressState,
  remote: ProgressState,
  now: Date = new Date(),
): ProgressState => {
  const removed = mergeDeletions(local.deletions, remote.deletions);
  const revived: string[] = [];

  // Merge the records first, then let the tombstones cut. Doing it the other
  // way round would hide an edit that is newer than the deletion, which is
  // exactly the case where the record should survive.
  const cut = <T extends Stamped>(
    collection: string,
    merged: Record<string, T>,
  ): Record<string, T> => {
    const result = applyDeletions(collection, merged, removed);
    revived.push(...result.revived);
    return result.records;
  };

  return {
    version: 1,
    skills: cut("skills", mergeRecords(local.skills, remote.skills)),
    course: cut("course", mergeRecords(local.course, remote.course)),
    problems: cut("problems", mergeRecords(local.problems, remote.problems)),
    companies: cut("companies", mergeRecords(local.companies, remote.companies)),
    applications: cut(
      "applications",
      mergeRecords(local.applications, remote.applications),
    ),
    opportunities: cut(
      "opportunities",
      mergeRecords(local.opportunities, remote.opportunities),
    ),
    customResources: mergeCustomResources(
      local.customResources,
      remote.customResources,
    ),
    dayLogs: mergeDayLogs(local.dayLogs, remote.dayLogs),
    deletions: pruneDeletions(removed, revived, now),
    settings: newer(
      local.settings as ProgressState["settings"] & Stamped,
      remote.settings as ProgressState["settings"] & Stamped,
    ),
  };
};

/** True when a state holds nothing worth sending. */
export const isEmptyProgress = (state: ProgressState): boolean =>
  Object.keys(state.skills).length === 0 &&
  Object.keys(state.course).length === 0 &&
  Object.keys(state.problems).length === 0 &&
  Object.keys(state.companies).length === 0 &&
  Object.keys(state.applications).length === 0 &&
  Object.keys(state.opportunities).length === 0 &&
  state.customResources.length === 0 &&
  Object.keys(state.dayLogs).length === 0 &&
  // A document whose only content is tombstones is not an empty one. It is a
  // document that says things were deleted, and treating it as nothing is how
  // a deletion gets quietly dropped on the way to the server.
  Object.keys(state.deletions).length === 0;

/** How much is in a state, for the "you are about to upload this" prompt. */
export interface ProgressSize {
  skills: number;
  days: number;
  problems: number;
  companies: number;
  applications: number;
  opportunities: number;
  hoursLogged: number;
  resources: number;
  total: number;
}

/**
 * How much is in a state, for the "this browser already has N records" prompt
 * on the account page.
 *
 * It counted five of the eight collections. Opportunities, day logs and
 * custom resources were each added to the document later and never added
 * here, so someone whose work is a month of logged hours and a dozen tracked
 * deadlines was told, on the page where they are deciding whether to sign in,
 * that this browser has nothing in it - the prompt is hidden entirely when
 * the total is zero. Which is the opposite of true, and the opposite of
 * reassuring.
 *
 * Tombstones are deliberately not counted. They are a record of what is gone
 * rather than something you have, and "4 records" that are all deletions
 * would be a strange thing to be reassured about.
 */
export const progressSize = (state: ProgressState): ProgressSize => {
  const skills = Object.keys(state.skills).length;
  const days = Object.keys(state.course).length;
  const problems = Object.keys(state.problems).length;
  const companies = Object.keys(state.companies).length;
  const applications = Object.keys(state.applications).length;
  const opportunities = Object.keys(state.opportunities).length;
  const hoursLogged = Object.keys(state.dayLogs).length;
  const resources = state.customResources.length;
  return {
    skills,
    days,
    problems,
    companies,
    applications,
    opportunities,
    hoursLogged,
    resources,
    total:
      skills +
      days +
      problems +
      companies +
      applications +
      opportunities +
      hoursLogged +
      resources,
  };
};
