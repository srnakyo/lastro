import type { VerifyOptions, VerifyOutcome } from "../commands/verify-run";

interface Waiter {
  codes: string[];
  options: VerifyOptions;
  resolve: (outcome: VerifyOutcome) => void;
  reject: (error: Error) => void;
}

/** How long a verify waits for the other calls of the same burst, so parallel agents share one run. */
export const GATHER_MS = 3000;

/**
 * One verify at a time for a session, the agent and its subagents together. Calls that arrive in the same burst,
 * or while a verify runs, wait and go in one run: each stage runs once for all of their requirements, instead of
 * the same suites running side by side and fighting for the machine.
 */
export class VerifyQueue {
  private waiting: Waiter[] = [];
  private running = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly run: (codes: string[], options: VerifyOptions) => Promise<VerifyOutcome>,
    private readonly gatherMs = GATHER_MS,
  ) {}

  /** Verifies these requirements (what changed when none is named) in the next run. */
  request(codes: string[], options: VerifyOptions = {}): Promise<VerifyOutcome> {
    return new Promise((resolve, reject) => {
      this.waiting.push({ codes: codes.map((c) => c.toUpperCase()), options, resolve, reject });
      this.schedule();
    });
  }

  private schedule() {
    if (this.running || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.gatherMs);
  }

  private async flush() {
    const batch = this.waiting.splice(0);
    if (batch.length === 0) return;
    this.running = true;
    try {
      await this.runBatch(batch);
    } finally {
      this.running = false;
      if (this.waiting.length) this.schedule();
    }
  }

  /**
   * The run takes every requirement named and, when a call named none, what changed; what one call asks for (the
   * slow tests, a forced run) the run does for all. A batch that fails as a whole (an unknown code) runs each call alone.
   */
  private async runBatch(batch: Waiter[]) {
    const codes = [...new Set(batch.flatMap((w) => w.codes))];
    const options: VerifyOptions = { slow: batch.some((w) => w.options.slow), force: batch.some((w) => w.options.force), changed: batch.some((w) => w.codes.length === 0) };
    try {
      const outcome = await this.run(codes, options);
      for (const w of batch) w.resolve(outcome);
    } catch (error) {
      if (batch.length === 1) return batch[0]?.reject(error as Error);
      for (const w of batch) await this.run(w.codes, w.options).then(w.resolve, w.reject);
    }
  }
}
