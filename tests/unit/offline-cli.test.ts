import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RunReport } from "@lastro/runner";
import { OfflineError, type LastroClient } from "../../packages/cli/src/api/client";
import { isLocal, serverDown } from "../../packages/cli/src/api/offline";
import { Outbox, PlanCache } from "../../packages/cli/src/commands/outbox";
import { pushedBranches } from "../../packages/cli/src/commands/pre-push";
import { localGates } from "../../packages/cli/src/commands/verify-run";
import { stopWarning } from "../../packages/cli/src/hooks/stop";

const root = () => {
  const dir = mkdtempSync(join(tmpdir(), "lastro-offline-"));
  mkdirSync(join(dir, ".lastro"));
  return dir;
};

const report = (status: "passed" | "failed"): RunReport => ({
  trigger: "dev", commit: "abc", branch: "main", dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 1, trees: {}, testFiles: {}, testFileLines: {}, testBlocks: {},
  stages: [{ requirement: "REQ-AAAAA", stage: "unit", condition: null, command: "bun test", exitCode: status === "passed" ? 0 : 1, status, durationMs: 1, output: "", env: {}, results: [], findings: [] }],
});

/** A client whose server is down, or that takes what it is sent. */
const client = (down: boolean, sent: unknown[] = []) => ({
  get: async () => { if (down) throw new OfflineError("http://localhost:4317"); return { requirements: [], config: {} }; },
  post: async (_path: string, body: unknown) => { if (down) throw new OfflineError("http://localhost:4317"); sent.push(body); return {}; },
}) as unknown as LastroClient;

describe("the CLI while the server is down (REQ-W0RK4)", () => {
  it("knows a refused connection from an answer, and a local server from a remote one", () => {
    expect(serverDown(Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } }))).toBe(true);
    // Bun's fetch: a plain Error whose code names the failure.
    expect(serverDown(Object.assign(new Error("Unable to connect. Is the computer able to access the url?"), { code: "ConnectionRefused" }))).toBe(true);
    expect(serverDown(new Error("401 unauthorized"))).toBe(false);
    expect(serverDown("down")).toBe(false);
    expect(isLocal("http://localhost:4317")).toBe(true);
    expect(isLocal("https://lastro.example.com")).toBe(false);
  });

  it("runs with the last plan it got, and keeps the run until the server answers, then sends it", async () => {
    const dir = root();
    const cache = new PlanCache(dir);
    expect((await cache.load(client(false), "billing", "/plan")).offline).toBe(false);
    expect(await cache.load(client(true), "billing", "/plan")).toEqual({ plan: { requirements: [], config: {} }, offline: true });
    await expect(cache.load(client(true), "other", "/plan")).rejects.toBeInstanceOf(OfflineError);

    const outbox = new Outbox(dir);
    outbox.keep("billing", report("passed"));
    expect(await outbox.flush(client(true))).toEqual({ sent: 0, left: 1 });
    const sent: unknown[] = [];
    expect(await outbox.flush(client(false, sent))).toEqual({ sent: 1, left: 0 });
    expect(sent).toHaveLength(1);
    expect(readdirSync(join(dir, ".lastro", ".out", "outbox"))).toEqual([]);
  });

  it("judges a run kept here by its stages", () => {
    expect(localGates(report("passed"))).toMatchObject({ status: "passed", gates: { "REQ-AAAAA": { pass: true } } });
    expect(localGates(report("failed")).gates["REQ-AAAAA"]?.agentCanFix).toEqual(["unit failed"]);
  });
});

describe("a red gate while building is said, not held (REQ-F4ST2)", () => {
  it("blocks a push only to a merge branch", () => {
    const stdin = "refs/heads/feat/x 1111 refs/heads/feat/x 0000\nrefs/heads/main 2222 refs/heads/main 3333\n";
    expect(pushedBranches(stdin)).toEqual(["feat/x", "main"]);
    expect(pushedBranches("")).toEqual([]);
  });

  it("tells the dev in one line what is red in the requirement being built", () => {
    expect(stopWarning({ "REQ-AAAAA": { pass: false, status: "building", agentCanFix: ["unit failed", "lint failed", "e2e failed"], askDev: [] } })).toBe("Lastro: still red while building (holds the review and the merge, not the work): REQ-AAAAA: unit failed; lint failed; …");
    expect(stopWarning({ "REQ-AAAAA": { pass: true, status: "building", agentCanFix: [], askDev: [] } })).toBeNull();
  });
});
