# Roadmap

Everything asked for on this project, what state it is in, and what is waiting on
a decision. This file is the record — it gets updated in the same commit as the
work it describes, so the checkbox and the code can never drift apart.

**Status key:** `[x]` shipped · `[~]` partly done · `[ ]` not started ·
`[!]` blocked or needs a decision · `[–]` declined, with the reason

Last updated: 24 December 2026 · 99 commits · 656 TS tests + 46 Python tests + 72 C++ checks · branch `main`

---

## Shipped

### Phase 1 — Foundation
- [x] Next.js 16 App Router + TypeScript (`strict`, no `any`) + Tailwind v4
- [x] React Flow (`@xyflow/react`) with `dagre` layout
- [x] Zustand store persisted to `localStorage`
- [x] Lucide icons, dark theme by default
- [x] Vitest set up
- [x] Content in typed data files: `domains.ts`, `skills.ts`, `paths.ts`, `resources.ts`
- [x] Progress stored separately from content, so editing content never wipes it
- [x] 10 domains including the new **Math** and **Quant**
- [x] 97 skills with prerequisites and one-sentence summaries
- [x] **C++ Fundamentals** and **Modern C++ & Performance** added to Programming
- [x] All 15 Quant skills, incl. Monte Carlo added beyond the original 14
- [x] 9 career paths, incl. **Quant Trader / Researcher / Developer**
- [x] Resource library seeded from the supplied links only — no invented URLs
- [x] `scripts/check-links.ts` + `npm run check:links` — 62 links, **61 live and 1 unreachable** at the last run (17 Dec 2026)
- [x] Tests: status computation, cycle detection, path maths, recommendation order

### Phase 2 — Atlas
- [x] Pan, zoom, minimap, fit view
- [x] Search with `/` shortcut, arrow keys, Enter to jump
- [x] Domain filter chips and career-path filter chips (they intersect)
- [x] Path selection dims everything off the path
- [x] Nodes show name, domain colour, status, and a resource progress bar
- [x] Side panel: summary, clickable prerequisites and unlocks, resources grouped
      beginner → intermediate → advanced with checkboxes, notes, proof link,
      hours logged, Mark done
- [x] Edges animate once a prerequisite is finished
- [x] Locked skills remain fully readable

### Phase 3 — Dashboard
- [x] Countdown to recruiting (1 Aug 2027) and the pace needed to finish in time
- [x] Overall %, skills done, unlocked now, in progress — scoped to the chosen path
- [x] Recommended next, ranked by how many skills each one unlocks
- [x] Progress by domain and by career path
- [x] Weekly hours chart, streak counter, table view
- [x] Proof-of-work list, newest first, flagging entries with no link yet

### Phase 4 — Notes, settings, data
- [x] Markdown notes with Write / Preview (hand-written safe parser, no HTML injection)
- [x] Proof links, hours log, streak
- [x] Export progress as JSON · import · reset with inline confirm
- [x] Editable recruiting target date

### Phase 5 — Release readiness
- [x] README: features, tech stack, how to add a skill / domain / path / resource
- [x] Real screenshots in `docs/screenshots/`
- [x] Vercel deploy instructions, both dashboard and CLI
- [x] Mobile fixes, keyboard path verified, app icon, metadata, `noindex`
- [x] Repo public at github.com/aabdulai116/career-compass, commits authored by you only

### Phase 7 — C++ order book (WebAssembly)
- [x] Price-time priority matching engine in C++20, 293 lines, no dependencies
- [x] Limit and market orders, cancel, multi-level sweeps, partial fills
- [x] 72 native assertions, clean under `-Wall -Wextra -Wpedantic` — `npm run test:engine`
- [x] Compiled to WebAssembly with Emscripten + embind — `npm run build:engine`
- [x] Typed TypeScript bridge, no wasm details leaking into React
- [x] Depth ladder, live stats, order entry, trade tape, imbalance bar
- [x] Market-making game on top of the engine — quote, get filled, manage inventory, scored on adverse selection

### Phase 15 — ready for other people, shipped
- [x] Error, crash and 404 pages — a thrown error showed a blank white page
- [x] Generated social preview card, so a shared link does not look suspicious
- [x] Site is findable now (robots index was off)
- [x] First-run bar pointing newcomers at the intake instead of the Atlas wall
- [x] Feedback link that opens a prefilled issue with the page and browser
- [x] Renamed to CareerCompass, GitHub repo renamed to career-compass

### Phase 14 — onboarding, opportunities, privacy and scale, shipped
- [x] **Start here**: a six-question intake that suggests a path and five
      first skills, for people who do not know what they want yet
- [x] **Opportunities**: 20 insight days, early programmes and conferences,
      all links verified, with deadlines you record rather than ones I guessed
- [x] **Privacy page** saying exactly what is stored and what is not
- [x] **Sync writes only what changed** — an idle sync now writes 0 rows
      instead of 531, measured
- [x] Rate limiting on /api/sync, per user
- [x] Nav scrolls on a phone now there are ten destinations

### Phase 13 — accounts, sync and CI, shipped
- [x] Sign in with Google (Auth.js v5), no passwords
- [–] **Microsoft sign-in** — code is ready, but Microsoft now requires a paid
      Azure account to register an app at all, university tenants refuse
      students, and registering in someone else's directory is not ours to do.
      Costs almost nothing to skip: Outlook users sign in with Google
- [x] Neon Postgres with Drizzle, twelve tables, migrations committed
- [x] Sync: one endpoint, server-side merge, last-write-wins per record
- [x] A Zustand middleware that timestamps changed records in one place
- [x] Works entirely signed out — no account needed to use the whole app
- [x] First sign-in adopts whatever the browser already had
- [x] Account deletion that cascades to every row
- [x] Integration tests against Postgres in-process (PGlite), no services
- [x] **GitHub Actions CI** — typecheck, lint, 656 TS tests, 46 Python tests,
      72 C++ assertions, build, and the link check on main
- [x] CI badge in the README (two green runs)
- [x] **Tombstones, so a deletion on one device is not undone by a stale one.**
      A deletion is a fact with a time, the same as an edit, and is merged the
      same way: `"collection:id" -> when`, in its own table, kept ninety days.
      Recorded in the stamping middleware, where a key present before an update
      and absent after it is the only trace a delete leaves, so none of the six
      reducers that remove things had to learn about it. A record edited after
      it was deleted survives and releases the tombstone. See DECISIONS.md

### Phase 11 — course practice and priorities, shipped
- [x] A priority on all 102 days — core, useful or skim — each with a line on
      why, judged against software engineering, AI and quant
- [x] Hours remaining per priority class, and a "next core day" pointer, so the
      signal is actionable rather than decorative
- [x] Filter the day list by priority
- [x] 205 practice exercises, two or three per day: core days get three, skim
      days get one
- [x] A Python editor on every runnable exercise, sharing the practice page's
      interpreter; packages load on demand so pandas, NumPy, matplotlib,
      scikit-learn and sqlite3 all work
- [x] Exercises that need a window, a browser or the network are marked, not
      faked
- [x] Time and space complexity recorded per NeetCode problem, shown on the
      collapsed row for revision

### Phase 6 — 100 Days of Code tracker
- [x] All 102 sections as data — titles, lecture counts, run times (sums to 57hr ✓)
- [x] Mark a day watched, with "up next" and progress by track
- [x] **A practice project for every one of the 100 days**, distinct from the
      course's own build for that day
- [x] Per-day notes, repo link, and a saved Udemy lecture link
- [x] Flow is: watch on Udemy → come back → record it here

---

## Next up

### Hardening — Phase 18, shipped
- [x] **The sync endpoint validates every record, not just the envelope.** It
      used to shape-check the top level and pass `skills`, `course`, `problems`
      and the rest straight through to typed Postgres columns. A day keyed
      "abc" became `NaN` in an integer column, a `notes` of null hit a not-null
      constraint, an `attempts` of "lots" failed its insert. Each was a 500.
      Every field is now coerced to the type its column expects, and 18 tests
      pin the cases that used to break.
- [x] **Collections are bounded** (1,000 skills, 500 course days, 1,000
      problems, and so on). Far above real use, and enough that one account
      cannot fill a free-tier database. Over the cap the document is refused
      rather than truncated, so nothing disappears unannounced.
- [x] **Database failures return 503, not an unhandled 500.** Neon's free tier
      sleeps and pools can be exhausted; the client now gets "keep your copy,
      try again" instead of a stack trace it cannot distinguish from its own bug.
- [x] **Security headers**: `frame-ancestors 'none'`, `X-Frame-Options`,
      `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
      Vercel already sent HSTS; the site was previously framable by anyone.
- [x] **`sslmode=verify-full`** in the connection string, documented in
      `.env.example`. Identical to `require` on pg 8, but pg 9 redefines
      `require` to stop verifying the certificate. Production is unaffected
      either way, since it uses the Neon WebSocket driver rather than `pg`.
- [x] **One unstamped record no longer fails the whole sync.** `CompanyVerdict`,
      `ApplicationProgress` and `OpportunityProgress` declare `updatedAt` as a
      required string, so validation coerced a missing one to `""`, and
      `new Date("")` is an Invalid Date. Drizzle raised `RangeError: Invalid
      time value` against the timestamp column, so a single record written by a
      client that never stamped that collection took down the entire request
      with an unhandled 500. An unparseable timestamp now falls back to the
      epoch, which is the rule the merge already used for an absent one.
- [x] **A link whose URL contains brackets now survives the notes parser.**
      The destination was read with `[^)\s]+`, which stops at the first `)`,
      so `[Quicksort](https://en.wikipedia.org/wiki/Quicksort_(algorithm))`
      became a link to `..._(algorithm` with a stray `)` printed beside it -
      a wrong destination, not a visibly broken one. Destinations are now read
      with a depth counter, and `<...>` works for a URL with spaces or
      parentheses that do not balance.
- [x] **The link checker stopped calling live sites dead.** A timeout or a
      connection reset was reported as a dead link, so `careers.imc.com` and
      `careers.sig.com` failed the job while both were plainly up - they just
      refuse GitHub's runner IPs. A transport failure is not an answer, so it
      is retried twice and then reported as *unreachable*, a verdict of its
      own that does not fail the run; only a server that actually says the
      page is gone counts as dead. The syscall code (`ECONNRESET` and friends)
      is surfaced too, which is what made this diagnosable at all. The YouTube
      path needed the same treatment separately: it called any non-OK page
      response "gone", so a run that YouTube happened to throttle reported
      three working videos as dead on a 429.
- [x] **The recruiting date is checked before anything does arithmetic on it.**
      Validation only asked whether it was a string, so `""`, `soon` or an ISO
      timestamp went straight through to `countdownTo` and `requiredPace`.
      Both date-subtract, so every derived figure became NaN, and since
      `NaN <= 0` is false the dashboard did not even fall back to "overdue" -
      it printed NaN. `isValidDayKey` already existed for the settings field
      and was simply never wired into the import and sync path; it is now, on
      the way in and on the way out, so a row written before the check cannot
      keep poisoning the page.
- [x] **A day log stays on the day it was logged.** `day_log`'s primary key is
      `(user_id, date)` and `loadProgress` keys the map by that column, but the
      date was taken from the payload's own field and the write path keyed off
      `entry.date` rather than the map key - the only collection here that did.
      A date field disagreeing with its key moved the entry to the day the
      field named, so an evening's hours came back on another date after a
      sync. Both layers now treat the key as the identity, and a key that is
      not a real calendar date is dropped, as a non-numeric course day already
      was.
- [x] **An opportunity deadline has to be a real date.** The check was a shape
      check, and `new Date(2026, 12, 45)` does not fail - Date rolls
      out-of-range components over, so that one landed on 14 February 2027 and
      the page reported a confident "58 days left". `2026-02-30` read as
      "closed 291d ago". On a page whose only job is not missing a deadline,
      a wrong countdown is worse than none. `isValidDayKey` round-trips the
      date and catches the rollover.
- [x] **"Up next" on the practice page stops lying.** It looked for a problem
      with no record at all rather than one that is not solved, so a problem
      you had attempted was stepped over - and attempting every problem while
      solving none emptied it entirely, which the page renders as "Done ·
      Every problem solved". An attempted problem is now what comes next,
      which is also what `recommendedProblems` has always said: a half-solved
      problem is the cheapest win.
- [x] **Spaced review arrives by the day, not by the clock.** The queue counted
      whole 24-hour periods from the moment of the solve, while every other
      date in the app is a calendar day. Two problems solved the same evening
      came due at different times of the following week - one solved at 01:00
      appeared on the morning of day seven, one solved at 22:00 not until that
      night - so the list filled up through the day instead of being complete
      when you opened it.
- [x] **An opportunity edit now actually syncs.** useSync decides whether to
      push by comparing a snapshot of the document, and the field list it built
      that snapshot from never got `opportunities` when the opportunities page
      was added. Marking one interested or applied produced a snapshot
      identical to the last agreed one, so it was never pushed - it sat in this
      browser until some unrelated edit happened to carry it. The snapshot is
      now built from `DOCUMENT_KEYS`, one list of the document's fields, and a
      test asserts that list matches `initialState` so it cannot drift again.
- [x] **An edit made during a sync is no longer dropped.** The push guarded
      against overlapping round trips with a single in-flight flag and returned
      early when it was set, so the push that a mid-sync edit scheduled found
      the flag, returned, and was never rescheduled - the edit then waited for
      some later edit to carry it. The coordination is now `coalesce()` in
      `src/lib/coalesce.ts`: one run at a time, a request made during a run
      earns exactly one more run, nothing to send ends it, and a failure stops
      it rather than retrying in a tight loop. Seven tests, because the hook
      itself cannot be tested without a React renderer this project does not
      have. The debounce timer is also cleared on unmount now.
- [x] **A failed account deletion now says so.** The route had no try/catch -
      the only one that did not - so a database blip was an unhandled 500 with
      a stack trace, and it had no rate limit, so a stuck button could retry a
      cascade across every table. Worse, the panel checked `response.ok` and
      did nothing when it was false: the spinner stopped, the page looked
      unchanged, and the reasonable reading was that the account was gone. It
      now reports what happened and says plainly that nothing was deleted.
- [x] **One failed wasm fetch no longer breaks the order book until reload.**
      The module promise was cached with `??=` whatever became of it, so a
      rejection was remembered forever: every later attempt awaited the same
      rejected promise and failed instantly with a stale error. Retrying could
      not work because nothing was ever retried. A failure is now forgotten.
      `engine.ts` was also the last lib module with no tests at all; it has ten
      now, covering the retry and the display helpers.
- [x] **You can cancel a resting order.** The C++ engine has always supported
      it and the bindings have always exposed `cancel(id)` — but the TypeScript
      bridge threw away the `restingId` the engine hands back, so the app had a
      way to cancel an order and no way to learn which order to name. The
      feature was unreachable, not missing. `limit()` now returns what became
      of the order, the lab lists what you have resting, and each row cancels.
      Fills are reconciled from the trades rather than polled, because a trade
      names its maker and a depth level does not.
- [x] **A note link written as internal can no longer leave the site.**
      `safeHref` decided the relative case by counting slashes, and a
      backslash is not a slash to that check while it is to the URL standard,
      so `/\evil.com` resolved to `https://evil.com/`. It now resolves the
      destination and confirms the origin did not change, so the guard and the
      browser use the same parser.
- [x] **One bad reason no longer takes out the internships board.** Every
      listing field was validated and the reasons map was a cast; its values
      render as a JSX child, and a non-string child is a thrown error, not a
      warning.
- [x] **The sync read is rate limited too.** POST was, GET was not, against
      the same database and with no body to pay for.
- [x] **Clearing progress no longer undoes itself.** `resetAll` recorded no
      deletions, so a signed-in account pushed an empty document, the server
      merged it as a union, and everything came back seconds after "Progress
      cleared." It now leaves a tombstone per record.
- [x] **A dead Python worker no longer leaves Run spinning.** `worker.onerror`
      reported the failure and neither failed the pending run — which sat on
      the 180-second boot budget — nor dropped the dead worker, so the next run
      posted into it and hung the same way.
- [x] **Export and import say what they actually did.** Export claimed it had
      saved only the tracked skills when the file is the whole document;
      import, which is a wholesale replace, named the file and never mentioned
      that it had just wiped what was here.
- [x] **One list of the document's collections, so the drift stops.** Three
      bugs this week had the same cause: a collection was added to the document
      and not to one of the places that enumerate it. Writing the list out by
      hand is what failed, so nothing writes it out by hand any more —
      `COLLECTIONS` in `progress-state.ts` carries the key and the label, and
      `progressSize`, `isEmptyProgress` and the account page's own breakdown
      all walk it. A test asserts `COLLECTIONS` plus the three
      non-collections is exactly `DOCUMENT_KEYS`, so a new field has to be
      classified before it compiles clean, and once classified it is counted
      everywhere without anyone remembering to.
- [x] **The account page counts everything you have.** `progressSize` counted
      five of the eight collections — opportunities, day logs and custom
      resources each arrived later and were never added — and the prompt it
      feeds is hidden entirely when the total is zero. So someone whose work
      was a month of logged hours and a dozen tracked deadlines was told, on
      the page where they decide whether to sign in, that this browser had
      nothing in it. `isEmptyProgress` had the same gap for tombstones, where
      calling a document of deletions "empty" is how a deletion gets dropped.
- [x] **robots.txt and a sitemap.** The app already asked to be indexed —
      `robots: index, follow` and a full set of OpenGraph tags — and then left
      a crawler to find eleven pages by following links out of a
      client-rendered graph, with several reachable only from the nav. No
      robots.txt at all meant a 404 and the default of indexing everything,
      including `/account` and `/settings`, which are nothing but one person's
      own data, and the API routes, where a crawler can only get a 401. The
      host they both use now comes from one place, `lib/site.ts`, because a
      sitemap that names the wrong host is worse than none — a search engine
      believes it.
- [x] **A full Content-Security-Policy.** Every directive is set rather than
      left to `default-src`: `wasm-unsafe-eval` for the two WebAssembly
      modules, jsdelivr in `script-src` and `connect-src` for Pyodide,
      `worker-src` for the Python runner, and `object-src`, `base-uri`,
      `form-action` and `frame-src` locked down. Checked against a production
      build — every page, the Python runner actually executing, and the engine
      actually matching — not guessed at.
      - Doing it found that the engine bridge built its import with
        `new Function`, which is eval. `wasm-unsafe-eval` permits WebAssembly
        and pointedly does not permit evaluating a string, so the order book
        went dead the moment the policy was real. Now a plain `import()` with
        `webpackIgnore` / `turbopackIgnore`.
      - `script-src` still carries `'unsafe-inline'`, and that gap is real: a
        nonce needs a request to stamp, and every page here is statically
        prerendered. A nonce with `'strict-dynamic'` was tried first and
        blocked every script on the page, because `strict-dynamic` ignores
        `'self'` and Next had stamped no nonces to trust. Making all eleven
        pages dynamic to buy a nonce is a worse trade than the gap.
- [x] **Shared-state rate limiting.** Done — counted in Postgres (`rate_limit`,
      migration 0004), one atomic upsert so two instances cannot both read the
      same number and both decide they are under the limit. A fixed window, not
      the sliding one the in-memory limiter uses: it lets through up to twice
      the limit across a boundary, which is still a limit, where a sliding
      window in SQL means a row per request. Fails open, because a limiter that
      fails closed turns a database outage into a total outage. The in-memory
      one stays for when there is no database.


### Internships — Phase 12, shipped
- [x] Roles listed by category from the verified SimplifyJobs feed, newest first
- [x] **A Python worker** (`worker/`, no dependencies) that fetches, classifies
      and writes the page's data; 46 tests
- [x] **The CPT work-authorisation filter**, built on what the data can actually
      support: the feed states a position for 14 of 5,066 active listings, and
      no title mentions a clearance, so the worker rules out 38 employers where
      citizenship is effectively a precondition and marks the rest unverified
- [x] **A personal CPT verdict per company**, recorded once and inherited by
      every future posting from that employer, overriding the generated answer
- [x] Filters: category, recency, degree, search, and my own stage
- [x] Saved / applied / interview / offer / rejected tracking, with notes
- [x] Duplicate requisitions grouped — 2,996 rows became 2,815, nothing dropped
- [x] Plain-http application forms flagged, since that is where personal
      details get typed
- [~] **"First to know" notifications** — still needs a backend. Shipped the
      honest offline version instead: the page remembers when you last opened
      it and marks what is new since. Real push needs a scheduler, storage and
      a delivery channel. *Still needs a decision on the stack.*
- [ ] Known-sponsor marking from the US Department of Labor's LCA disclosure
      files, which would let a listing cite a real filing rather than a guess

### LeetCode & NeetCode — Phase 10, shipped
- [x] All eighteen patterns, in NeetCode's own order, because the order is the
      curriculum
- [x] Every problem links out to LeetCode; the seven Premium ones link to the
      free mirror NeetCode publishes instead
- [x] Every problem badged **Blind 75** where it is one, and the whole list
      switchable between NeetCode 150 and Blind 75 — the stats rescope with it
- [x] Per-problem: notes, your own solution, sittings, minutes, a
      "needed the walkthrough" flag, time and space complexity, and links to
      NeetCode's video and solution
- [x] **In-browser code runner** — Pyodide, real CPython 3.14 via WebAssembly,
      in a Web Worker, no backend
- [x] **Spaced review queue** — a problem you needed the walkthrough for comes
      back in 7 days, a second-sitting solve in 21, a clean first solve in 45.
      Most overdue first
- [x] Filters: scope, status, difficulty, pattern, title search
- [x] Data generated from NeetCode's own published problem file, so no slug or
      video id is hand-typed — `npm run sync:problems`
- [!] **Company tags** — LeetCode sells these as Premium, so I will not scrape
      them. Two routes: you tag as you go, or you point me at a public
      community dataset and I import it labelled as community-sourced.
      *Still needs your choice.*
- [x] Problem statements stay on LeetCode — that text is theirs, so each row
      carries metadata plus your work, and a button to open the real thing
- [ ] A test harness with per-problem cases. Deliberately not built: the real
      cases live on LeetCode, and cases I invent only check my own assumptions.
      The runner executes whatever you write, asserts included

### Opportunities
- [x] Insight days and spring/early-insight programmes
- [x] Fully funded conferences for SWE and quant
- [x] Deadline countdowns — on dates you record, not ones invented here
- [x] Curated by hand — there is no API for these, and the page says so
- [!] **Scheduled "look for opportunities" task** — you mentioned you already had
      one; I checked this machine and there are none. *Say the word and I'll create it.*

---

## Waiting on you
- [ ] **Deploy to Vercel** — `npx vercel`, needs your login so it has to be you
- [x] **Google OAuth registered**, verified end to end: a real sign-in wrote
      your account and progress to Neon
- [–] **Microsoft Entra** — blocked by Microsoft, see docs/SETUP.md
- [x] **Neon database created**, 13 tables migrated, zero drift against the
      committed migrations
- [x] **"Why I built this" written** — Amos's own reason: arriving with no
      club, no list and no one to ask, and wanting the next first-year to
      have the map he did not

---

## Declined, and why
- [–] **Mirroring the Udemy course** onto the platform. Re-hosting Dr. Angela Yu's
      videos, transcripts or exercises is copyright infringement and breaks
      Udemy's terms; buying the course licenses you to watch it, not republish it.
      On a public repo it also invites a DMCA notice against your name.
      **Replaced by** the Phase 6 tracker, which holds structure, your notes, your
      projects and your progress, and sends you to Udemy to watch.
- [–] **Scraping LeetCode Premium company tags.** Paywalled data; see the route above.

---

## Skills this project is built to demonstrate

The aim is breadth that is **load-bearing** — every technology here is present
because a feature genuinely needs it, not because it looks good in a list. An
interviewer who asks "why Postgres here?" should get an answer about the problem,
not about the CV.

### Proven today

| Skill area | Where it shows |
|---|---|
| TypeScript, `strict`, no `any` | 9,700 lines across 49 files |
| React 19 / Next.js App Router | Three routed pages, server and client split |
| **Graph algorithms** | Cycle detection, topological sort, transitive closure, prerequisite closure — all hand-written and tested |
| **Layout algorithms** | dagre for rank, custom greedy row-packing for domain bands |
| Data visualisation + a11y | Palette validated against CVD and contrast, not eyeballed |
| **Parser writing** | Markdown subset parsed to a tree, no `dangerouslySetInnerHTML` |
| Security thinking | href scheme allowlist, XSS-safe rendering by construction |
| State & persistence | Zustand, schema validation on import, forward-compatible state |
| Testing | 197 unit tests, including data-integrity tests that fail the build |
| Tooling / DX | Link checker that distinguishes "embedding disabled" from "dead" |

### The gap

The repo is **99.2% TypeScript**. For someone targeting software engineering, AI
*and* quant, a single-language frontend project tells one third of the story. The
three additions below each close a gap **and** are needed by the roadmap anyway.

### Planned, load-bearing additions

**1. Work-authorisation classifier — Python, NLP, data engineering** *(AI gap)*

I measured the obvious approach and it failed: 5,056 of 5,070 active listings
leave the sponsorship field as `Other`. The signal only exists in the job
description prose. So the CPT filter has to read the text — fetch the posting,
extract work-authorisation statements, classify into *citizenship required /
no sponsorship / CPT acceptable / silent*, and report a confidence.

This is the strongest story in the whole project: the naive approach was tried,
*measured*, shown not to work, and replaced with something that does.

Carries: Python, text classification, evaluation against a hand-labelled set,
precision/recall trade-offs where a false negative costs a real opportunity.

**2. Ingestion worker — Python, scheduling, data pipeline** *(backend gap)*

Poll the feed, normalise, dedupe against what has been seen, detect genuinely new
postings, write to a database, trigger notifications. Idempotent, because a cron
job that double-notifies is worse than one that misses.

Carries: Python, Postgres schema design and indexing, cron, idempotency, change
detection, structured logging, Docker for the worker.

**3. Order-book matching engine — C++ compiled to WebAssembly** *(quant gap)* — **SHIPPED**

The Quant Developer path on the Atlas is Low Latency C++ and Market
Microstructure, and the project currently proves neither. A price-time priority
matching engine in C++, compiled to WASM, running in the browser, with a
visualiser and a market-making game on top.

It is load-bearing: the engine has to process order flow fast enough to stay
smooth, which is the actual reason to reach for C++ and WASM. It is also already
on the plan — Day 89 and Day 95 of the course tracker.

Carries: modern C++, WebAssembly, performance measurement, and market
microstructure as a *demonstrated* understanding rather than a line on a CV.

**4. Pyodide code runner — WebAssembly, sandboxing** *(done, Phase 10)*

Real CPython 3.14 in the browser for the practice page, in a Web Worker so a
runaway loop can be killed without taking the tab with it.

**5. CI/CD — GitHub Actions** *(cheap, visible)*

Run typecheck, lint, tests and the link checker on every push. A green badge on
the README is the single clearest signal that the tests are real.

### What this makes the language bar say

TypeScript · **Python** · **C++** — three languages, each earning its place.
That is the diversity a recruiter sees before reading a word.

### Presentation
- [x] README rewritten for phases 6–9, with a "what this demonstrates" section and
      screenshots of the course tracker, the order book and the game
- [ ] Consider a small monorepo (`apps/web`, `services/ingest`, `packages/engine`)
      so the structure itself shows the range
- [x] README and screenshots extended for the practice page (Phase 10)
- [x] GitHub Actions running every suite on push (Phase 13)
- [x] CI badge (added once runs went green)

---

## Ideas parked for later
*Nothing yet — tell me an idea and it lands here with a date.*

---

## Decisions log
Non-obvious engineering choices live in [DECISIONS.md](DECISIONS.md), one section
per phase.
