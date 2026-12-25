import { isValidDayKey } from "@/lib/dates";
import type {
  ApplicationProgress,
  ApplicationStage,
  CompanyVerdict,
  CptVerdict,
  CustomResource,
  DayLog,
  DayProgress,
  OpportunityProgress,
  ProblemProgress,
  ProblemStatus,
  ProgressState,
  SkillProgress,
} from "@/lib/types";

/**
 * The parts of the progress document that are not tied to React.
 *
 * These live apart from the Zustand store because the store is a client
 * module, and a "use client" file cannot be called from a route handler - the
 * server simply throws at runtime, which no amount of typechecking catches.
 * The sync endpoint validates what a browser posts with exactly the same
 * parser an imported JSON file goes through, so it has to be importable from
 * both sides.
 */

export const DEFAULT_RECRUITING_DATE = "2027-08-01";

/**
 * The recruiting date drives the countdown and the required pace, and both do
 * date arithmetic on it. An unparseable one makes every derived number NaN,
 * and NaN <= 0 is false, so the dashboard reported neither a countdown nor
 * "overdue" - it printed NaN. Only a real calendar date gets through; anything
 * else falls back to the default rather than poisoning the maths.
 */
export const safeRecruitingDate = (value: unknown): string =>
  typeof value === "string" && isValidDayKey(value)
    ? value
    : DEFAULT_RECRUITING_DATE;
/**
 * Deliberately still the old slug. The app was renamed to CareerCompass, but
 * this key is where every existing user's progress physically lives in their
 * browser. Renaming it would not migrate anything - it would silently hand
 * everyone a blank app and leave their real work orphaned under a key nothing
 * reads. Changing it needs a migration that copies the old key first, and
 * there is no reason to: it is invisible to users.
 */
export const STORAGE_KEY = "amos-career-path:progress:v1";

/**
 * Every field of the synced document, in one list.
 *
 * Three places have to agree on what the document is: what persists to local
 * storage, what exportState sends, and what useSync compares to decide that
 * something changed. Each of those spelled the fields out separately, and
 * opportunities was added to only two of them - so an edit to an opportunity
 * produced a snapshot identical to the last agreed one and was never pushed.
 * The list is here, and a test asserts it matches initialState, so a field
 * added to ProgressState cannot be quietly left out of the comparison again.
 */
/**
 * The collections of records, as opposed to the three fields that are not
 * collections: version, settings and deletions.
 *
 * This exists because the same mistake has now been made three times, in
 * three different places, with the same cause each time: a collection was
 * added to the document and not to something that enumerates it. The sync
 * snapshot missed opportunities, so an opportunity edit was never pushed.
 * progressSize missed opportunities, day logs and custom resources, so the
 * account page said a month of logged hours was nothing. The snapshot missed
 * deletions the day they were added.
 *
 * Writing the list out by hand is what failed, so nothing writes it out by
 * hand any more. Anything that needs "every collection" walks this, the label
 * included - the account page used to carry its own copy of those too. Adding
 * a field to ProgressState fails the DOCUMENT_KEYS test until it is either
 * listed here or classified as one of the three that are not collections, and
 * once it is here it is counted everywhere without anyone remembering to.
 */
export const COLLECTIONS = [
  { key: "skills", label: "Skills" },
  { key: "course", label: "Days" },
  { key: "problems", label: "Problems" },
  { key: "companies", label: "Companies" },
  { key: "applications", label: "Applications" },
  { key: "opportunities", label: "Opportunities" },
  { key: "dayLogs", label: "Hours logged" },
  { key: "customResources", label: "Resources" },
] as const satisfies readonly { key: keyof ProgressState; label: string }[];

export type CollectionKey = (typeof COLLECTIONS)[number]["key"];

/** The document's fields that hold no records. */
export const NON_COLLECTION_KEYS = [
  "version",
  "deletions",
  "settings",
] as const satisfies readonly (keyof ProgressState)[];

/** How many records a collection holds, whether it is a map or an array. */
export const countIn = (state: ProgressState, key: CollectionKey): number => {
  const value = state[key];
  return Array.isArray(value) ? value.length : Object.keys(value).length;
};

export const DOCUMENT_KEYS = [
  "version",
  "skills",
  "course",
  "problems",
  "companies",
  "applications",
  "opportunities",
  "customResources",
  "dayLogs",
  "deletions",
  "settings",
] as const satisfies readonly (keyof ProgressState)[];

export const initialState: ProgressState = {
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
    recruitingDate: DEFAULT_RECRUITING_DATE,
    selectedPathId: null,
    internshipsSeenAt: null,
    onboardedAt: null,
  },
};

/* ------------------------------------------------------------- the limits */

/**
 * Caps, not guesses at normal use.
 *
 * Checking the top-level shape was enough while this only read a file the
 * user picked themselves. It is not enough for the sync endpoint, which takes
 * the same document from the network: every one of these values is on its way
 * to a typed Postgres column, and several of those columns are integer, real,
 * boolean or not-null. An attempts of "lots", a day keyed "abc" or a notes of
 * null is not bad data, it is a failed insert and a 500.
 *
 * So each field is coerced to the type its column expects, and each
 * collection is bounded. The caps sit far above any real user - the course is
 * a hundred days, the practice set a hundred and fifty problems - and exist
 * to stop one account turning a free-tier database into a landfill.
 */
const CAPS = {
  skills: 1_000,
  course: 500,
  problems: 1_000,
  companies: 5_000,
  applications: 5_000,
  opportunities: 1_000,
  dayLogs: 5_000,
  customResources: 2_000,
  deletions: 20_000,
} as const;

/** Notes, pasted solutions and exercise code are genuinely long. */
const LONG_TEXT = 50_000;
/** Urls, ids, dates, complexity jottings. */
const SHORT_TEXT = 2_000;
/** Per-day exercise code is a map; bound its keys too. */
const MAX_EXERCISES_PER_DAY = 100;

/* ------------------------------------------------------------- coercion */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown, max: number = SHORT_TEXT): string =>
  typeof value === "string" ? value.slice(0, max) : "";

const nullableText = (value: unknown, max: number = SHORT_TEXT): string | null =>
  typeof value === "string" ? value.slice(0, max) : null;

/** Only a real boolean is true. "false" and 0 are not. */
const flag = (value: unknown): boolean => value === true;

/** Finite, non-negative, bounded. NaN and Infinity would both fail the insert. */
const decimal = (value: unknown, max: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(value, 0), max)
    : 0;

const whole = (value: unknown, max: number): number =>
  Math.round(decimal(value, max));

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T => (allowed.includes(value as T) ? (value as T) : fallback);

const optionalOneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
): T | undefined => (allowed.includes(value as T) ? (value as T) : undefined);

const stamp = (value: unknown): string | undefined =>
  typeof value === "string" ? value.slice(0, SHORT_TEXT) : undefined;

const textList = (value: unknown, maxItems: number): string[] =>
  Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .slice(0, maxItems)
        .map((item) => item.slice(0, SHORT_TEXT))
    : [];

const textMap = (value: unknown, maxKeys: number): Record<string, string> => {
  if (!isRecord(value)) return {};
  const out: Record<string, string> = {};
  for (const key of Object.keys(value).slice(0, maxKeys)) {
    out[key.slice(0, SHORT_TEXT)] = text(value[key], LONG_TEXT);
  }
  return out;
};

/**
 * Walks one collection, dropping entries that are not objects and refusing
 * the whole document when there are implausibly many. Refusing beats silently
 * truncating: losing the overflow without saying so would look like the app
 * ate someone's work.
 */
const collection = <T>(
  value: unknown,
  cap: number,
  label: string,
  make: (raw: Record<string, unknown>, key: string) => T | null,
): { ok: true; value: Record<string, T> } | { ok: false; error: string } => {
  if (!isRecord(value)) return { ok: true, value: {} };
  const keys = Object.keys(value);
  if (keys.length > cap) {
    return { ok: false, error: `Too many ${label}: ${keys.length} (limit ${cap}).` };
  }
  const out: Record<string, T> = {};
  for (const key of keys) {
    const raw = value[key];
    if (!isRecord(raw)) continue;
    const made = make(raw, key);
    if (made !== null) out[key.slice(0, SHORT_TEXT)] = made;
  }
  return { ok: true, value: out };
};

/* --------------------------------------------------------- the records */

const skill = (raw: Record<string, unknown>): SkillProgress => ({
  status: optionalOneOf(raw.status, ["in_progress", "done"] as const),
  notes: text(raw.notes, LONG_TEXT),
  proofUrl: text(raw.proofUrl),
  hoursLogged: decimal(raw.hoursLogged, 100_000),
  completedAt: nullableText(raw.completedAt),
  resourcesWatched: textList(raw.resourcesWatched, 500),
  updatedAt: stamp(raw.updatedAt),
});

/** The key becomes an integer column, so a key that is not a number is dropped. */
const courseDay = (raw: Record<string, unknown>, key: string): DayProgress | null => {
  const day = Number(key);
  if (!Number.isInteger(day) || day < 0 || day > 100_000) return null;
  return {
    watched: flag(raw.watched),
    projectDone: flag(raw.projectDone),
    exercisesDone: textList(raw.exercisesDone, MAX_EXERCISES_PER_DAY),
    exerciseCode: textMap(raw.exerciseCode, MAX_EXERCISES_PER_DAY),
    notes: text(raw.notes, LONG_TEXT),
    repoUrl: text(raw.repoUrl),
    lectureUrl: text(raw.lectureUrl),
    completedAt: nullableText(raw.completedAt),
    updatedAt: stamp(raw.updatedAt),
  };
};

const problem = (raw: Record<string, unknown>): ProblemProgress => ({
  status: oneOf<ProblemStatus>(raw.status, ["attempted", "solved"], "attempted"),
  attempts: whole(raw.attempts, 100_000),
  minutes: whole(raw.minutes, 1_000_000),
  notes: text(raw.notes, LONG_TEXT),
  timeComplexity: text(raw.timeComplexity),
  spaceComplexity: text(raw.spaceComplexity),
  solution: text(raw.solution, LONG_TEXT),
  usedHint: flag(raw.usedHint),
  solvedAt: nullableText(raw.solvedAt),
  lastAttemptAt: nullableText(raw.lastAttemptAt),
  updatedAt: stamp(raw.updatedAt),
});

const company = (raw: Record<string, unknown>): CompanyVerdict => ({
  cpt: oneOf<CptVerdict>(raw.cpt, ["ok", "no", "unsure"], "unsure"),
  note: text(raw.note, LONG_TEXT),
  updatedAt: text(raw.updatedAt),
});

const application = (raw: Record<string, unknown>): ApplicationProgress => ({
  stage: oneOf<ApplicationStage>(
    raw.stage,
    ["saved", "applied", "interview", "offer", "rejected"],
    "saved",
  ),
  notes: text(raw.notes, LONG_TEXT),
  updatedAt: text(raw.updatedAt),
});

const opportunity = (raw: Record<string, unknown>): OpportunityProgress => ({
  deadline: text(raw.deadline),
  interested: flag(raw.interested),
  applied: flag(raw.applied),
  notes: text(raw.notes, LONG_TEXT),
  updatedAt: text(raw.updatedAt),
});

/**
 * The map key is the day, and the date field has to agree with it.
 *
 * day_log's primary key is (user_id, date) and loadProgress keys the map by
 * that column, so a date field taken from the payload could disagree with the
 * key it arrived under - and the entry then came back on the day the field
 * named, not the day it was logged. Hours moved to another date on the next
 * sync, which is as close to losing them as makes no difference.
 *
 * A key that is not a real calendar date is dropped, exactly as a non-numeric
 * course day is: every chart and streak parses the key, so such a row is
 * invisible everywhere in the app and would only sit in the database
 * unreachable.
 */
const dayLog = (raw: Record<string, unknown>, key: string): DayLog | null =>
  isValidDayKey(key)
    ? {
        date: key,
        hours: decimal(raw.hours, 24 * 366),
        resources: whole(raw.resources, 100_000),
      }
    : null;

/**
 * Tombstones, as "collection:id" -> ISO time.
 *
 * Only the six collections that carry a timestamp can be tombstoned; day logs
 * are counters merged by taking the larger side, and custom resources are
 * append-only, so neither has a deletion to record. An entry whose key names
 * anything else, or whose value is not a usable time, is dropped rather than
 * stored: it could only ever delete something by accident.
 */
const DELETABLE = new Set([
  "skills",
  "course",
  "problems",
  "companies",
  "applications",
  "opportunities",
]);

/**
 * A tombstone for every record currently in the document, as of `at`.
 *
 * This is what "clear everything" has to leave behind. Clearing replaced the
 * whole document and recorded no deletions, so on a signed-in account the next
 * sync pushed an empty document, the server merged it with what it still had -
 * and a merge without tombstones is a union, so everything came straight back.
 * "Progress cleared." followed a few seconds later by all of it reappearing.
 */
export const tombstoneEverything = (
  state: ProgressState,
  at: string,
): Record<string, string> => {
  const deletions: Record<string, string> = { ...state.deletions };
  for (const { key } of COLLECTIONS) {
    // Day logs and custom resources cannot be tombstoned - one is a counter
    // merged by taking the larger side, the other is append-only - so the
    // validator would drop these, and writing them would be a lie.
    if (!DELETABLE.has(key)) continue;
    for (const id of Object.keys(state[key])) {
      deletions[`${key}:${id}`] = at;
    }
  }
  return deletions;
};

export const isDeletionKey = (key: string): boolean => {
  const at = key.indexOf(":");
  return at > 0 && at < key.length - 1 && DELETABLE.has(key.slice(0, at));
};

const deletions = (
  value: unknown,
): { ok: true; value: Record<string, string> } | { ok: false; error: string } => {
  if (!isRecord(value)) return { ok: true, value: {} };
  const keys = Object.keys(value);
  if (keys.length > CAPS.deletions) {
    return {
      ok: false,
      error: `Too many deletions: ${keys.length} (limit ${CAPS.deletions}).`,
    };
  }
  const out: Record<string, string> = {};
  for (const key of keys) {
    if (!isDeletionKey(key)) continue;
    const at = value[key];
    if (typeof at !== "string") continue;
    const when = new Date(at);
    if (Number.isNaN(when.getTime())) continue;
    out[key.slice(0, SHORT_TEXT)] = at.slice(0, SHORT_TEXT);
  }
  return { ok: true, value: out };
};

/** An array, not a map, and every column is not-null, so partial rows go. */
const customResource = (raw: unknown): CustomResource | null => {
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "string" || raw.id === "") return null;
  return {
    id: raw.id.slice(0, SHORT_TEXT),
    skillId: text(raw.skillId),
    title: text(raw.title),
    url: text(raw.url),
    addedAt: text(raw.addedAt),
  };
};

/* ------------------------------------------------------------ the parser */

/** Shape check for imported JSON; anything unrecognised is rejected, not merged. */
export const parseProgressState = (
  raw: unknown,
): { ok: true; state: ProgressState } | { ok: false; error: string } => {
  if (!isRecord(raw)) {
    return { ok: false, error: "File is not a JSON object." };
  }
  if (raw.version !== 1) {
    return { ok: false, error: `Unsupported version: ${String(raw.version)}.` };
  }
  if (!isRecord(raw.skills)) {
    return { ok: false, error: "Missing a skills object." };
  }

  const skills = collection(raw.skills, CAPS.skills, "skills", skill);
  if (!skills.ok) return skills;
  // Exports written before the course tracker existed simply have none.
  const course = collection(raw.course, CAPS.course, "course days", courseDay);
  if (!course.ok) return course;
  // Exports written before the practice tracker existed simply have none.
  const problems = collection(raw.problems, CAPS.problems, "problems", problem);
  if (!problems.ok) return problems;
  // Exports written before the internships page existed simply have none.
  const companies = collection(raw.companies, CAPS.companies, "companies", company);
  if (!companies.ok) return companies;
  const applications = collection(
    raw.applications,
    CAPS.applications,
    "applications",
    application,
  );
  if (!applications.ok) return applications;
  const opportunities = collection(
    raw.opportunities,
    CAPS.opportunities,
    "opportunities",
    opportunity,
  );
  if (!opportunities.ok) return opportunities;
  const dayLogs = collection(raw.dayLogs, CAPS.dayLogs, "day logs", dayLog);
  if (!dayLogs.ok) return dayLogs;
  // Exports written before tombstones existed simply have none.
  const removed = deletions(raw.deletions);
  if (!removed.ok) return removed;

  const rawResources = Array.isArray(raw.customResources) ? raw.customResources : [];
  if (rawResources.length > CAPS.customResources) {
    return {
      ok: false,
      error: `Too many custom resources: ${rawResources.length} (limit ${CAPS.customResources}).`,
    };
  }
  const customResources = rawResources
    .map(customResource)
    .filter((item): item is CustomResource => item !== null);

  const settings = isRecord(raw.settings) ? raw.settings : {};

  return {
    ok: true,
    state: {
      version: 1,
      skills: skills.value,
      course: course.value,
      problems: problems.value,
      companies: companies.value,
      applications: applications.value,
      opportunities: opportunities.value,
      customResources,
      dayLogs: dayLogs.value,
      deletions: removed.value,
      settings: {
        recruitingDate: safeRecruitingDate(settings.recruitingDate),
        selectedPathId: nullableText(settings.selectedPathId),
        internshipsSeenAt: nullableText(settings.internshipsSeenAt),
        onboardedAt: nullableText(settings.onboardedAt),
        // Carried through, not rebuilt: dropping it would make settings lose
        // every merge, because an undefined stamp always loses to a real one.
        updatedAt: stamp(settings.updatedAt),
      },
    },
  };
};
