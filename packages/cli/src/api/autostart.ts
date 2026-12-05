import { spawn } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { serverStart } from "../config/credentials";
import { isLocal } from "./offline";

const WAIT_MS = 90_000;
const STEP_MS = 1_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether anything answers at the URL: any HTTP answer means the server is up. */
async function answers(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2_000) });
    return true;
  } catch {
    return false;
  }
}

/** Where the started server writes its output, so a failed start can be read. */
export const serverLog = () => join(process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"), "lastro", "server.log");

/**
 * Starts the local server this machine runs, when `lastro autostart` told how, and waits until it answers.
 * Only one start per process: a server that does not come up is not started again on every call.
 */
export class Autostart {
  private tried = false;

  constructor(private readonly url: string) {}

  /** Starts the server and returns at once (a hook cannot wait for it); false when there is nothing to start. */
  kick(): boolean {
    if (this.tried || !isLocal(this.url)) return false;
    this.tried = true;
    const start = serverStart(this.url);
    if (!start) return false;
    mkdirSync(join(serverLog(), ".."), { recursive: true });
    const out = openSync(serverLog(), "a");
    console.error(`lastro: the server at ${this.url} is down; starting it (${start.command}, log in ${serverLog()})`);
    const child = spawn("sh", ["-c", start.command], { cwd: start.cwd, detached: true, stdio: ["ignore", out, out] });
    child.unref();
    return true;
  }

  /** Starts the server and waits until it answers. */
  async revive(): Promise<boolean> {
    if (!this.kick()) return false;
    for (let waited = 0; waited < WAIT_MS; waited += STEP_MS) {
      if (await answers(this.url)) return true;
      await sleep(STEP_MS);
    }
    console.error(`lastro: the server did not answer in ${WAIT_MS / 1000} s; see ${serverLog()}`);
    return false;
  }
}
