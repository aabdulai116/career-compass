import { describe, expect, it } from "vitest";
import { coalesce } from "@/lib/coalesce";

/** A job you can hold open, to make "during a run" a real thing. */
const held = (): {
  job: () => Promise<boolean>;
  release: () => void;
  runs: number;
} => {
  let resolve: (() => void) | null = null;
  const state = {
    runs: 0,
    job: () => {
      state.runs += 1;
      return new Promise<boolean>((done) => {
        resolve = () => done(true);
      });
    },
    release: () => {
      const r = resolve;
      resolve = null;
      r?.();
    },
  };
  return state;
};

describe("coalesce", () => {
  it("runs the job when nothing is running", async () => {
    let runs = 0;
    const run = coalesce(async () => {
      runs += 1;
      return true;
    });
    await run();
    expect(runs).toBe(1);
  });

  it("never runs two at once", async () => {
    const h = held();
    const run = coalesce(h.job);
    void run();
    void run();
    void run();
    expect(h.runs).toBe(1);
    h.release();
  });

  it("goes again for a request made while it was running", async () => {
    // The dropped edit, exactly: a push is in the air, an edit arrives, and
    // the old code lost it. One more run has to happen.
    const h = held();
    const run = coalesce(h.job);
    const first = run();
    void run();
    h.release();
    await Promise.resolve();
    h.release();
    await first;
    expect(h.runs).toBe(2);
  });

  it("goes again once, not once per request", async () => {
    const h = held();
    const run = coalesce(h.job);
    const first = run();
    void run();
    void run();
    void run();
    h.release();
    await Promise.resolve();
    h.release();
    await first;
    expect(h.runs).toBe(2);
  });

  it("does not go again when there is nothing left to send", async () => {
    // The response the job adopted already contained the edit.
    const h = held();
    const run = coalesce(h.job, () => false);
    const first = run();
    void run();
    h.release();
    await first;
    expect(h.runs).toBe(1);
  });

  it("stops on failure rather than retrying in a loop", async () => {
    let runs = 0;
    const run = coalesce(async () => {
      runs += 1;
      return false;
    });
    await run();
    expect(runs).toBe(1);
  });

  it("is usable again after a failure", async () => {
    let runs = 0;
    let ok = false;
    const run = coalesce(async () => {
      runs += 1;
      return ok;
    });
    await run();
    ok = true;
    await run();
    expect(runs).toBe(2);
  });
});
