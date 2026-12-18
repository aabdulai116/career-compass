/**
 * Run an async job one at a time, without losing a request made while it runs.
 *
 * The sync push needed this and did not have it. It guarded against two
 * overlapping pushes with a single "in flight" flag and returned early when it
 * was set - so an edit made during a push scheduled a push that found the flag,
 * returned, and was never rescheduled. That edit then sat in the browser until
 * some later edit happened to carry it along.
 *
 * Dropping the request is the wrong half to drop. The right behaviour is to
 * remember it and go again once, which is what this does:
 *
 *   - idle: run now;
 *   - already running: remember the request and return, and the run in
 *     progress goes again when it lands;
 *   - several requests during one run: still exactly one more run, because the
 *     job always sends the current state rather than a queued copy of it;
 *   - the job returned false, meaning it failed: stop, rather than retry in a
 *     tight loop against something that is not answering.
 *
 * `hasMore` is the last word before going again. The extra run exists to carry
 * something that was not in the last one, so if nothing is outstanding by then
 * - the merge that just landed already included it - there is nothing to send
 * and the loop ends.
 */
export const coalesce = (
  job: () => Promise<boolean>,
  hasMore: () => boolean = () => true,
): (() => Promise<void>) => {
  let running = false;
  let requested = false;

  return async (): Promise<void> => {
    if (running) {
      requested = true;
      return;
    }

    running = true;
    try {
      for (;;) {
        requested = false;
        if (!(await job())) return;
        if (!requested || !hasMore()) return;
      }
    } finally {
      running = false;
      requested = false;
    }
  };
};
