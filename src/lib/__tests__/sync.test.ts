import { describe, expect, it } from "vitest";
import {
  DELETION_TTL_DAYS,
  applyDeletions,
  isEmptyProgress,
  mergeDeletions,
  pruneDeletions,
  mergeCustomResources,
  mergeDayLogs,
  mergeProgress,
  mergeRecords,
  newer,
  progressSize,
} from "@/lib/sync";
import type { ProgressState } from "@/lib/types";
import {
  COLLECTIONS,
  DOCUMENT_KEYS,
  NON_COLLECTION_KEYS,
  type CollectionKey,
} from "@/lib/progress-state";

/** progressSize reports a list now, so the tests read one entry out of it. */
const countOf = (
  size: ReturnType<typeof progressSize>,
  key: CollectionKey,
): number => size.counts.find((entry) => entry.key === key)?.count ?? -1;

const base = (): ProgressState => ({
  version: 1,
  skills: {},
  course: {},
  problems: {},
  companies: {},
  applications: {},
  opportunities: {},
  customResources: [],
  dayLogs: {},
  deletions: {},
  settings: {
    recruitingDate: "2027-08-01",
    selectedPathId: null,
    internshipsSeenAt: null,
    onboardedAt: null,
  },
});

/** A tiny stamped record, so the generic infers something with a field. */
type Rec = { v: number; updatedAt?: string };
const rec = (v: number, updatedAt?: string): Rec => ({ v, updatedAt });

describe("newer", () => {
  it("takes the later timestamp", () => {
    expect(newer(rec(1, "2026-01-02"), rec(2, "2026-01-01")).v).toBe(1);
    expect(newer(rec(1, "2026-01-01"), rec(2, "2026-01-02")).v).toBe(2);
  });

  it("prefers a stamped record over an unstamped one", () => {
    expect(newer(rec(1, "2026-01-01"), rec(2)).v).toBe(1);
    expect(newer(rec(1), rec(2, "2026-01-01")).v).toBe(2);
  });

  it("gives ties to the server, so a plain read cannot overwrite", () => {
    expect(newer(rec(1, "2026-01-01"), rec(2, "2026-01-01")).v).toBe(2);
    expect(newer(rec(1), rec(2)).v).toBe(2);
  });
});

describe("mergeRecords", () => {
  it("keeps records only one side has", () => {
    const merged = mergeRecords(
      { a: rec(1, "2026-01-01") },
      { b: rec(2, "2026-01-01") },
    );
    expect(Object.keys(merged).sort()).toEqual(["a", "b"]);
  });

  it("resolves a record both sides have by timestamp", () => {
    const merged = mergeRecords(
      { a: rec(1, "2026-02-01") },
      { a: rec(2, "2026-01-01") },
    );
    expect(merged.a.v).toBe(1);
  });

  it("never drops a record", () => {
    const local = { a: rec(1, "2026-01-01"), b: rec(1, "2026-01-01") };
    const remote = { b: rec(2, "2026-02-01"), c: rec(2, "2026-01-01") };
    expect(Object.keys(mergeRecords(local, remote)).sort()).toEqual(["a", "b", "c"]);
  });

  it("handles either side being empty", () => {
    expect(mergeRecords({}, { a: rec(1, "x") })).toHaveProperty("a");
    expect(mergeRecords({ a: rec(1, "x") }, {})).toHaveProperty("a");
    expect(mergeRecords<Rec>({}, {})).toEqual({});
  });
});

describe("mergeDayLogs", () => {
  it("takes the larger count, because activity cannot un-happen", () => {
    const merged = mergeDayLogs(
      { "2026-11-01": { date: "2026-11-01", hours: 3, resources: 1 } },
      { "2026-11-01": { date: "2026-11-01", hours: 1, resources: 5 } },
    );
    expect(merged["2026-11-01"]).toEqual({
      date: "2026-11-01",
      hours: 3,
      resources: 5,
    });
  });

  it("keeps days only one side knows about", () => {
    const merged = mergeDayLogs(
      { a: { date: "a", hours: 1, resources: 0 } },
      { b: { date: "b", hours: 2, resources: 0 } },
    );
    expect(Object.keys(merged).sort()).toEqual(["a", "b"]);
  });
});

describe("mergeCustomResources", () => {
  it("unions by id and keeps them in the order they were added", () => {
    const merged = mergeCustomResources(
      [{ id: "a", skillId: "s", title: "A", url: "u", addedAt: "2026-02-01" }],
      [{ id: "b", skillId: "s", title: "B", url: "u", addedAt: "2026-01-01" }],
    );
    expect(merged.map((r) => r.id)).toEqual(["b", "a"]);
  });

  it("does not duplicate a resource both sides have", () => {
    const entry = { id: "a", skillId: "s", title: "A", url: "u", addedAt: "2026-01-01" };
    expect(mergeCustomResources([entry], [entry])).toHaveLength(1);
  });
});

describe("mergeProgress", () => {
  it("combines work done on two devices without losing either", () => {
    const laptop = base();
    laptop.problems["two-sum"] = {
      status: "solved", attempts: 1, minutes: 20, notes: "", timeComplexity: "O(n)",
      spaceComplexity: "O(n)", solution: "", usedHint: false,
      solvedAt: "2026-11-01T00:00:00.000Z", lastAttemptAt: null,
      updatedAt: "2026-11-01T00:00:00.000Z",
    };
    const phone = base();
    phone.course["9"] = {
      watched: true, projectDone: false, exercisesDone: [], exerciseCode: {},
      notes: "", repoUrl: "", lectureUrl: "", completedAt: null,
      updatedAt: "2026-11-02T00:00:00.000Z",
    };

    const merged = mergeProgress(phone, laptop);
    expect(merged.problems["two-sum"]).toBeDefined();
    expect(merged.course["9"]).toBeDefined();
  });

  it("takes the newer settings", () => {
    const local = base();
    local.settings = { ...local.settings, recruitingDate: "2028-01-01", updatedAt: "2026-12-01" };
    const remote = base();
    remote.settings = { ...remote.settings, recruitingDate: "2027-08-01", updatedAt: "2026-01-01" };
    expect(mergeProgress(local, remote).settings.recruitingDate).toBe("2028-01-01");
  });

  it("is idempotent", () => {
    const state = base();
    state.companies.stripe = { cpt: "ok", note: "", updatedAt: "2026-11-01" };
    const once = mergeProgress(state, state);
    expect(mergeProgress(once, once)).toEqual(once);
  });

  it("is order-independent for records only one side has", () => {
    const a = base();
    a.companies.stripe = { cpt: "ok", note: "", updatedAt: "2026-11-01" };
    const b = base();
    b.companies.anduril = { cpt: "no", note: "", updatedAt: "2026-11-01" };
    expect(Object.keys(mergeProgress(a, b).companies).sort()).toEqual(
      Object.keys(mergeProgress(b, a).companies).sort(),
    );
  });

  it("always reports version 1", () => {
    expect(mergeProgress(base(), base()).version).toBe(1);
  });
});

describe("isEmptyProgress and progressSize", () => {
  it("recognises a state with nothing in it", () => {
    expect(isEmptyProgress(base())).toBe(true);
  });

  it("recognises a state with anything in it", () => {
    const state = base();
    state.companies.stripe = { cpt: "ok", note: "", updatedAt: "x" };
    expect(isEmptyProgress(state)).toBe(false);
  });

  it("counts what would be uploaded", () => {
    const state = base();
    state.companies.stripe = { cpt: "ok", note: "", updatedAt: "x" };
    state.applications.j1 = { stage: "applied", notes: "", updatedAt: "x" };
    const size = progressSize(state);
    expect(countOf(size, "companies")).toBe(1);
    expect(countOf(size, "applications")).toBe(1);
    expect(size.total).toBe(2);
  });
});

describe("tombstones", () => {
  const at = (iso: string) => ({ updatedAt: iso });

  it("keeps the later of two removals of the same record", () => {
    expect(
      mergeDeletions(
        { "skills:a": "2026-11-01T00:00:00.000Z" },
        { "skills:a": "2026-11-05T00:00:00.000Z", "skills:b": "2026-11-02T00:00:00.000Z" },
      ),
    ).toEqual({
      "skills:a": "2026-11-05T00:00:00.000Z",
      "skills:b": "2026-11-02T00:00:00.000Z",
    });
  });

  it("drops a record the tombstone outranks", () => {
    const result = applyDeletions(
      "skills",
      { a: at("2026-11-01T00:00:00.000Z"), b: at("2026-11-01T00:00:00.000Z") },
      { "skills:a": "2026-11-02T00:00:00.000Z" },
    );
    expect(Object.keys(result.records)).toEqual(["b"]);
    expect(result.revived).toEqual([]);
  });

  it("keeps a record edited after it was deleted, and releases the tombstone", () => {
    const result = applyDeletions(
      "skills",
      { a: at("2026-11-03T00:00:00.000Z") },
      { "skills:a": "2026-11-02T00:00:00.000Z" },
    );
    expect(Object.keys(result.records)).toEqual(["a"]);
    expect(result.revived).toEqual(["skills:a"]);
  });

  it("treats an unstamped record as older than any deletion", () => {
    const result = applyDeletions("skills", { a: {} }, { "skills:a": "2026-11-02T00:00:00.000Z" });
    expect(result.records).toEqual({});
  });

  it("lets go of a tombstone past the time to live", () => {
    const now = new Date("2026-12-18T00:00:00.000Z");
    const fresh = new Date(now.getTime() - 10 * 86_400_000).toISOString();
    const stale = new Date(now.getTime() - (DELETION_TTL_DAYS + 1) * 86_400_000).toISOString();
    expect(
      pruneDeletions({ "skills:fresh": fresh, "skills:stale": stale }, [], now),
    ).toEqual({ "skills:fresh": fresh });
  });

  it("does not resurrect a record the other device still holds", () => {
    // The scenario this whole thing exists for: cleared on a laptop, and a
    // phone that has not synced since still has it.
    const laptop: ProgressState = {
      ...base(),
      problems: {},
      deletions: { "problems:two-sum": "2026-11-10T00:00:00.000Z" },
    };
    const phone: ProgressState = {
      ...base(),
      problems: {
        "two-sum": { status: "solved", updatedAt: "2026-11-01T00:00:00.000Z" },
      } as unknown as ProgressState["problems"],
    };
    const merged = mergeProgress(laptop, phone, new Date("2026-11-11T00:00:00.000Z"));
    expect(merged.problems).toEqual({});
    // The tombstone is kept, or the next device to sync would put it back.
    expect(merged.deletions["problems:two-sum"]).toBe("2026-11-10T00:00:00.000Z");
  });

  it("does let the other device put it back if it did so afterwards", () => {
    const laptop: ProgressState = {
      ...base(),
      problems: {},
      deletions: { "problems:two-sum": "2026-11-10T00:00:00.000Z" },
    };
    const phone: ProgressState = {
      ...base(),
      problems: {
        "two-sum": { status: "solved", updatedAt: "2026-11-12T00:00:00.000Z" },
      } as unknown as ProgressState["problems"],
    };
    const merged = mergeProgress(laptop, phone, new Date("2026-11-13T00:00:00.000Z"));
    expect(Object.keys(merged.problems)).toEqual(["two-sum"]);
    expect(merged.deletions).toEqual({});
  });

  it("converges: merging the result again changes nothing", () => {
    const laptop: ProgressState = {
      ...base(),
      problems: {},
      deletions: { "problems:two-sum": "2026-11-10T00:00:00.000Z" },
    };
    const phone: ProgressState = {
      ...base(),
      problems: {
        "two-sum": { status: "solved", updatedAt: "2026-11-01T00:00:00.000Z" },
      } as unknown as ProgressState["problems"],
    };
    const now = new Date("2026-11-11T00:00:00.000Z");
    const once = mergeProgress(laptop, phone, now);
    expect(mergeProgress(once, phone, now)).toEqual(once);
    expect(mergeProgress(phone, once, now)).toEqual(once);
  });
});

describe("the document summaries account for every collection", () => {
  /** One entry in every collection the document has. */
  const oneOfEverything = (): ProgressState => ({
    ...base(),
    skills: { probability: { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["skills"],
    course: { "1": { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["course"],
    problems: { "two-sum": { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["problems"],
    companies: { jane: { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["companies"],
    applications: { "listing-1": { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["applications"],
    opportunities: { "mlh-1": { updatedAt: "2026-12-01T00:00:00.000Z" } } as unknown as ProgressState["opportunities"],
    dayLogs: { "2026-12-01": { date: "2026-12-01", hours: 2, resources: 1 } },
    customResources: [{ id: "r1" }] as unknown as ProgressState["customResources"],
  });

  it("counts a record from every collection, not five of eight", () => {
    // It counted five. Opportunities, day logs and custom resources each
    // arrived later and were never added, so someone whose work was a month
    // of logged hours was told this browser had nothing in it.
    expect(progressSize(oneOfEverything()).total).toBe(8);
  });

  it("counts each collection on its own line too", () => {
    const size = progressSize(oneOfEverything());
    expect(countOf(size, "opportunities")).toBe(1);
    expect(countOf(size, "dayLogs")).toBe(1);
    expect(countOf(size, "customResources")).toBe(1);
  });

  it("does not count tombstones as things you have", () => {
    const state: ProgressState = {
      ...base(),
      deletions: { "problems:two-sum": "2026-12-01T00:00:00.000Z" },
    };
    expect(progressSize(state).total).toBe(0);
  });

  it("does not call a document of tombstones empty", () => {
    // Counting it as nothing is how a deletion gets dropped on the way out.
    const state: ProgressState = {
      ...base(),
      deletions: { "problems:two-sum": "2026-12-01T00:00:00.000Z" },
    };
    expect(isEmptyProgress(state)).toBe(false);
    expect(isEmptyProgress(base())).toBe(true);
  });

  it("is not empty when any one collection has something in it", () => {
    const full = oneOfEverything();
    expect(isEmptyProgress(full)).toBe(false);
  });
});

describe("the collection manifest", () => {
  it("plus the three non-collections is the whole document", () => {
    // This is the guard. A field added to ProgressState has to be classified
    // as a collection or as one of the three that are not, and either way it
    // is then counted, compared and persisted without anyone remembering to.
    const classified = [
      ...COLLECTIONS.map((c) => c.key as string),
      ...(NON_COLLECTION_KEYS as readonly string[]),
    ].sort();
    expect(classified).toEqual([...DOCUMENT_KEYS].sort());
  });

  it("classifies each field once and only once", () => {
    const classified = [
      ...COLLECTIONS.map((c) => c.key as string),
      ...(NON_COLLECTION_KEYS as readonly string[]),
    ];
    expect(new Set(classified).size).toBe(classified.length);
  });

  it("gives every collection a label for the account page", () => {
    for (const collection of COLLECTIONS) {
      expect(collection.label.trim()).not.toBe("");
    }
  });
});
