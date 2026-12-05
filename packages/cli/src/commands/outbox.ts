import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RunReport } from "@lastro/runner";
import { OfflineError, type LastroClient } from "../api/client";

interface Queued {
  project: string;
  report: RunReport;
}

/**
 * Runs made while the server was down, kept under .lastro/.out/outbox/ and sent, oldest first, the next time it
 * answers: a verify never loses its run because the server was restarting.
 */
export class Outbox {
  private readonly dir: string;

  constructor(root: string) {
    this.dir = join(root, ".lastro", ".out", "outbox");
  }

  keep(project: string, report: RunReport) {
    mkdirSync(this.dir, { recursive: true });
    writeFileSync(join(this.dir, `${Date.now()}-${project}.json`), JSON.stringify({ project, report } satisfies Queued));
  }

  pending(): string[] {
    return existsSync(this.dir) ? readdirSync(this.dir).filter((f) => f.endsWith(".json")).sort() : [];
  }

  /** Sends what is kept, oldest first; stops at the first one the server does not take, and keeps the rest. */
  async flush(client: LastroClient): Promise<{ sent: number; left: number }> {
    let sent = 0;
    for (const name of this.pending()) {
      const file = join(this.dir, name);
      const queued = JSON.parse(readFileSync(file, "utf8")) as Queued;
      try {
        await client.post(`/projects/${queued.project}/runs`, queued.report);
      } catch (error) {
        if (error instanceof OfflineError) break;
        // The server refused it (the requirement is gone, the report is stale): it will never take it.
        console.error(`lastro: a run kept while the server was down was refused, dropped: ${(error as Error).message}`);
      }
      rmSync(file);
      sent += 1;
    }
    return { sent, left: this.pending().length };
  }
}

/** The verify plan as the server last gave it, so a verify still runs while the server is down. */
export class PlanCache {
  private readonly file: string;

  constructor(root: string) {
    this.file = join(root, ".lastro", ".out", "verify-plan.json");
  }

  async load<T>(client: LastroClient, project: string, path: string): Promise<{ plan: T; offline: boolean }> {
    try {
      const plan = await client.get<T>(path);
      mkdirSync(join(this.file, ".."), { recursive: true });
      writeFileSync(this.file, JSON.stringify({ project, plan }));
      return { plan, offline: false };
    } catch (error) {
      if (!(error instanceof OfflineError) || !existsSync(this.file)) throw error;
      const cached = JSON.parse(readFileSync(this.file, "utf8")) as { project: string; plan: T };
      if (cached.project !== project) throw error;
      return { plan: cached.plan, offline: true };
    }
  }
}
