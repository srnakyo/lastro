import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Small per-repository state the hooks keep between calls, under .lastro/.out/ (not versioned). */
export class HookState {
  constructor(private readonly root: string) {}

  private file(name: string) {
    const dir = join(this.root, ".lastro", ".out");
    mkdirSync(dir, { recursive: true });
    return join(dir, name);
  }

  blocks(session: string): number {
    const f = this.file(`stop-blocks-${session.replace(/[^\w-]/g, "")}.json`);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { count: number }).count : 0;
  }

  setBlocks(session: string, count: number) {
    writeFileSync(this.file(`stop-blocks-${session.replace(/[^\w-]/g, "")}.json`), JSON.stringify({ count }));
  }

  /**
   * The requirement an agent works on: the one it declared (`lastro req start|work`, lastro_start), seen by the
   * hooks. A subagent has its own, so its edits do not go to what another agent started; the main agent falls
   * back to the one `lastro req start|work` last recorded for the repository.
   */
  current(agent: string | null = null): string | null {
    const own = this.file(`current-agent-${(agent ?? "main").replace(/[^\w-]/g, "")}.json`);
    if (existsSync(own)) return (JSON.parse(readFileSync(own, "utf8")) as { code: string }).code;
    const shared = this.file("current.json");
    return !agent && existsSync(shared) ? (JSON.parse(readFileSync(shared, "utf8")) as { code: string }).code : null;
  }

  /** Recorded by `lastro req start|work` for the repository. */
  setCurrent(code: string) {
    writeFileSync(this.file("current.json"), JSON.stringify({ code, at: new Date().toISOString() }));
  }

  /** Recorded by the hooks when an agent (null: the main one) declares what it works on. */
  setCurrentFor(agent: string | null, code: string) {
    writeFileSync(this.file(`current-agent-${(agent ?? "main").replace(/[^\w-]/g, "")}.json`), JSON.stringify({ code, at: new Date().toISOString() }));
  }

  /** The changed files' content before a shell command, to tell afterwards what it changed. */
  keepSnapshot(call: string, files: Record<string, string>) {
    writeFileSync(this.file(`bash-${call.replace(/[^\w-]/g, "")}.json`), JSON.stringify(files));
  }

  takeSnapshot(call: string): Record<string, string> | null {
    const f = this.file(`bash-${call.replace(/[^\w-]/g, "")}.json`);
    if (!existsSync(f)) return null;
    const files = JSON.parse(readFileSync(f, "utf8")) as Record<string, string>;
    rmSync(f, { force: true });
    return files;
  }

  /** A pause recorded in the last 30 minutes: it holds for that whole window, not for one turn. */
  takePause(): string | null {
    const f = this.file("pause.json");
    if (!existsSync(f)) return null;
    const pause = JSON.parse(readFileSync(f, "utf8")) as { reason: string; at: number };
    if (Date.now() - pause.at < 30 * 60_000) return pause.reason;
    rmSync(f, { force: true });
    return null;
  }

  /** `lastro verify` is running on this machine: written when it starts, removed when it ends. */
  verifyRunning(): boolean {
    const f = this.file("verify-running.json");
    if (!existsSync(f)) return false;
    const { pid } = JSON.parse(readFileSync(f, "utf8")) as { pid: number };
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      rmSync(f, { force: true });
      return false;
    }
  }

  markVerifyRunning(running: boolean) {
    const f = this.file("verify-running.json");
    if (running) writeFileSync(f, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
    else rmSync(f, { force: true });
  }

  /** The gate the agent was last blocked with: blocking again on the same one says nothing new. */
  lastBlocked(session: string): string | null {
    const f = this.file(`last-block-${session.replace(/[^\w-]/g, "")}.json`);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { key: string }).key : null;
  }

  setLastBlocked(session: string, key: string | null) {
    const f = this.file(`last-block-${session.replace(/[^\w-]/g, "")}.json`);
    if (key) writeFileSync(f, JSON.stringify({ key }));
    else rmSync(f, { force: true });
  }

  /** The gate the agent was already told about and let go after the block limit: the same one is not repeated. */
  settled(session: string): string | null {
    const f = this.file(`settled-${session.replace(/[^\w-]/g, "")}.json`);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { key: string }).key : null;
  }

  setSettled(session: string, key: string | null) {
    const f = this.file(`settled-${session.replace(/[^\w-]/g, "")}.json`);
    if (key) writeFileSync(f, JSON.stringify({ key }));
    else rmSync(f, { force: true });
  }

  /** Whether this session's sign of life is due (one a minute at most); when it is, the time is kept as sent. */
  heartbeatDue(session: string, now = Date.now(), everyMs = 60_000): boolean {
    const f = this.file(`alive-${session.replace(/[^\w-]/g, "")}.json`);
    const last = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { at: number }).at : 0;
    if (now - last < everyMs) return false;
    writeFileSync(f, JSON.stringify({ at: now }));
    return true;
  }

  pause(reason: string) {
    writeFileSync(this.file("pause.json"), JSON.stringify({ reason, at: Date.now() }));
  }
}
