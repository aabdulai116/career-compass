/**
 * Verifies every URL in src/data/resources.ts and src/data/opportunities.ts.
 *
 *   npm run check:links
 *
 * YouTube videos and playlists are checked through the public oEmbed endpoint,
 * because a plain request to youtube.com answers 200 even for a deleted video.
 * oEmbed is not the whole story though: it answers 401 when the owner has merely
 * turned off embedding, and those videos are still perfectly watchable. So a
 * non-200 from oEmbed falls back to fetching the page and reading YouTube's own
 * playabilityStatus, which does distinguish "cannot embed" from "gone".
 * YouTube channel URLs have no oEmbed record at all and go straight to a GET.
 * Everything else gets a HEAD, then a GET if the server dislikes HEAD.
 *
 * A link is only called dead when a server actually said so. A timeout, a reset
 * or a DNS failure is no answer at all, so it is reported separately as
 * unreachable and does not fail the run - otherwise the check goes red for
 * reasons that have nothing to do with the link, and a check that cries wolf
 * is one people stop reading.
 *
 * Nothing is edited or removed automatically: the script prints a table and exits
 * non-zero so a dead link is a decision I make, not a silent deletion.
 */

import { opportunities } from "../src/data/opportunities";
import { resources, uniqueResourceLinks } from "../src/data/resources";
import { skillById } from "../src/data/skills";

const TIMEOUT_MS = 20_000;
const CONCURRENCY = 6;
/** A transport failure is retried before it is believed. */
const RETRIES = 2;
const RETRY_PAUSE_MS = 1_500;
/** Generic client name; no personal details go out with these requests. */
const USER_AGENT = "career-compass-link-checker/1.0";

/**
 * ok        - the server answered and the page is there.
 * warn      - the server answered, but it is gating automated requests.
 * unreachable - no answer at all; says nothing about the page.
 * dead      - the server answered, and the page is gone.
 */
type Verdict = "ok" | "warn" | "unreachable" | "dead";

interface Check {
  url: string;
  title: string;
  creator: string;
  verdict: Verdict;
  method: string;
  status: string;
  note: string;
}

const isYouTube = (url: string): boolean => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "youtube.com" || host === "youtu.be" || host === "m.youtube.com";
  } catch {
    return false;
  }
};

/** Channel and user pages have no oEmbed record, only videos and playlists do. */
const isYouTubeChannel = (url: string): boolean => {
  try {
    const { pathname } = new URL(url);
    return (
      pathname.startsWith("/@") ||
      pathname.startsWith("/channel/") ||
      pathname.startsWith("/c/") ||
      pathname.startsWith("/user/")
    );
  } catch {
    return false;
  }
};

const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      redirect: "follow",
      headers: { "user-agent": USER_AGENT, ...(init.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retries a request that never got a reply. One reset or slow handshake from a
 * datacentre IP is not evidence about a URL, and these two failures were the
 * whole reason the job went red on live career sites.
 */
const fetchWithRetry = async (
  url: string,
  init: RequestInit,
): Promise<Response> => {
  let last: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    try {
      return await fetchWithTimeout(url, init);
    } catch (error) {
      last = error;
      if (attempt < RETRIES) await sleep(RETRY_PAUSE_MS * (attempt + 1));
    }
  }
  throw last;
};

/** Node buries the useful part - the syscall code - in error.cause. */
const describeError = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  if (error.name === "AbortError") return `no reply within ${TIMEOUT_MS / 1000}s`;
  const cause: unknown = (error as { cause?: unknown }).cause;
  const code =
    typeof cause === "object" && cause !== null && "code" in cause
      ? String((cause as { code: unknown }).code)
      : "";
  return code === "" ? error.message : `${error.message} (${code})`;
};

const unreachable = (
  method: string,
  error: unknown,
): Omit<Check, "url" | "title" | "creator"> => ({
  verdict: "unreachable",
  method,
  status: "no reply",
  note: describeError(error),
});

const checkOEmbed = async (url: string): Promise<Omit<Check, "url" | "title" | "creator">> => {
  const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
  try {
    const response = await fetchWithRetry(endpoint, { method: "GET" });
    if (response.ok) {
      const body: unknown = await response.json();
      const actualTitle =
        typeof body === "object" && body !== null && "title" in body
          ? String((body as { title: unknown }).title)
          : "";
      return {
        verdict: "ok",
        method: "oembed",
        status: String(response.status),
        note: actualTitle,
      };
    }
    return youTubePageFallback(url, response.status);
  } catch (error) {
    return unreachable("oembed", error);
  }
};

/**
 * Second opinion for a YouTube link oEmbed refused. Reads the watch page and
 * trusts YouTube's own playabilityStatus; for a playlist, a missing list is a
 * real 404, so the status code is enough.
 */
const youTubePageFallback = async (
  url: string,
  oembedStatus: number,
): Promise<Omit<Check, "url" | "title" | "creator">> => {
  const method = `oembed+GET`;
  try {
    const response = await fetchWithRetry(url, { method: "GET" });
    if (!response.ok) {
      // 429 is YouTube throttling this IP, and 403 is it refusing one. Both
      // are statements about the caller, not the video, and checkPlain has
      // always read them that way - this path simply never did, so a run that
      // happened to get throttled reported perfectly good videos as gone.
      const gated = response.status === 429 || response.status === 403;
      return {
        verdict: gated ? "warn" : "dead",
        method,
        status: String(response.status),
        note: gated
          ? `page ${response.status}: YouTube is throttling this network, not the video`
          : `oEmbed ${oembedStatus}, page ${response.status}: gone`,
      };
    }
    const body = await response.text();
    const playability = /"playabilityStatus":\{"status":"([A-Z_]+)"/.exec(body);
    if (playability !== null) {
      if (playability[1] === "OK") {
        return {
          verdict: "ok",
          method,
          status: "200",
          note: `embedding disabled (oEmbed ${oembedStatus}); video plays on YouTube`,
        };
      }
      // LOGIN_REQUIRED and AGE_VERIFICATION_REQUIRED mean "this network is
      // being asked to sign in", not "this video is gone". YouTube serves
      // that wall to datacenter IPs, so every CI run saw it and the job
      // failed on links that are demonstrably fine from a browser. A check
      // that always fails is a check people learn to ignore, so it is
      // reported as needing a human rather than as dead.
      const needsAHuman =
        playability[1] === "LOGIN_REQUIRED" ||
        playability[1] === "AGE_VERIFICATION_REQUIRED";
      return {
        verdict: needsAHuman ? "warn" : "dead",
        method,
        status: "200",
        note: needsAHuman
          ? `${playability[1]} - YouTube is gating this network, not the video; open it yourself`
          : `playabilityStatus ${playability[1]}`,
      };
    }
    if (url.includes("/playlist?") && body.includes('"playlistId"')) {
      return {
        verdict: "ok",
        method,
        status: "200",
        note: `embedding disabled (oEmbed ${oembedStatus}); playlist exists`,
      };
    }
    return {
      verdict: "warn",
      method,
      status: "200",
      note: `oEmbed ${oembedStatus} and the page gave no clear answer; open it yourself`,
    };
  } catch (error) {
    return unreachable(method, error);
  }
};

const checkPlain = async (url: string): Promise<Omit<Check, "url" | "title" | "creator">> => {
  // Plenty of servers refuse HEAD, so a HEAD that fails in any way is not a
  // verdict; it only saves a GET when it succeeds.
  try {
    const head = await fetchWithTimeout(url, { method: "HEAD" });
    if (head.ok) {
      return { verdict: "ok", method: "HEAD", status: String(head.status), note: "" };
    }
  } catch {
    // Fall through to GET, which is the request that decides.
  }

  try {
    const response = await fetchWithRetry(url, { method: "GET" });
    if (response.ok) {
      return { verdict: "ok", method: "GET", status: String(response.status), note: "" };
    }
    const gated = response.status === 403 || response.status === 429;
    return {
      verdict: gated ? "warn" : "dead",
      method: "GET",
      status: String(response.status),
      note: gated
        ? "blocked automated requests; open it in a browser to confirm"
        : response.statusText,
    };
  } catch (error) {
    return unreachable("GET", error);
  }
};

const checkOne = async (link: {
  url: string;
  title: string;
  creator: string;
}): Promise<Check> => {
  const result =
    isYouTube(link.url) && !isYouTubeChannel(link.url)
      ? await checkOEmbed(link.url)
      : await checkPlain(link.url);
  return { ...link, ...result };
};

const inBatches = async <T, R>(
  items: T[],
  size: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> => {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(worker))));
  }
  return out;
};

const truncate = (value: string, width: number): string =>
  value.length <= width ? value : `${value.slice(0, width - 1)}…`;

const printTable = (rows: Check[]): void => {
  const columns: [string, number, (c: Check) => string][] = [
    [
      "",
      2,
      (c) =>
        c.verdict === "ok" ? "ok" : c.verdict === "warn" ? "!!" : c.verdict === "unreachable" ? "??" : "XX",
    ],
    ["STATUS", 6, (c) => c.status],
    ["VIA", 6, (c) => c.method],
    ["TITLE", 46, (c) => c.title],
    ["URL", 62, (c) => c.url],
    ["NOTE", 40, (c) => c.note],
  ];
  const line = (cells: string[]): string =>
    cells.map((cell, i) => truncate(cell, columns[i][1]).padEnd(columns[i][1])).join("  ");
  console.log(line(columns.map((c) => c[0])));
  console.log(line(columns.map((c) => "-".repeat(Math.min(c[1], 8)))));
  for (const row of rows) console.log(line(columns.map(([, , get]) => get(row))));
};

const main = async (): Promise<void> => {
  // Opportunities are checked alongside resources: they are hand-curated
  // links to other people's pages, which is exactly the thing that rots.
  const links = [
    ...uniqueResourceLinks.map((r) => ({
      url: r.url,
      title: r.title,
      creator: r.creator,
    })),
    ...opportunities.map((o) => ({
      url: o.url,
      title: o.name,
      creator: o.organisation,
    })),
  ];

  console.log(
    `Checking ${links.length} links: ${uniqueResourceLinks.length} resources, ` +
      `${opportunities.length} opportunities…\n`,
  );

  const results = await inBatches(links, CONCURRENCY, checkOne);
  const order: Record<Verdict, number> = { dead: 0, unreachable: 1, warn: 2, ok: 3 };
  results.sort((a, b) => order[a.verdict] - order[b.verdict] || a.title.localeCompare(b.title));

  printTable(results);

  const dead = results.filter((r) => r.verdict === "dead");
  const warn = results.filter((r) => r.verdict === "warn");
  const noReply = results.filter((r) => r.verdict === "unreachable");
  const ok = results.length - dead.length - warn.length - noReply.length;

  console.log(
    `\n${ok} ok, ${warn.length} needs a human, ${noReply.length} unreachable, ` +
      `${dead.length} dead`,
  );

  if (warn.length > 0) {
    console.log("\nNeeds a human (the site answered, but gates automated requests):");
    for (const r of warn) console.log(`  ${r.url}  - ${r.note}`);
  }

  if (noReply.length > 0) {
    console.log(
      `\nUnreachable from here after ${RETRIES + 1} attempts. No server answered, so` +
        "\nthis is not evidence the page is gone - check by hand if it persists:",
    );
    for (const r of noReply) console.log(`  ${r.url}  - ${r.note}`);
  }

  if (dead.length > 0) {
    console.log("\nDead links, and the skills that reference them:");
    for (const r of dead) {
      const owners = resources
        .filter((entry) => entry.url === r.url)
        .map((entry) => skillById[entry.skillId]?.name ?? entry.skillId);
      console.log(`  ${r.url}`);
      console.log(`      ${r.title} - ${r.creator}`);
      console.log(`      status ${r.status} via ${r.method}: ${r.note}`);
      console.log(`      referenced by: ${[...new Set(owners)].join(", ")}`);
    }
    process.exitCode = 1;
  }
};

void main();
