import { projectConfigSchema } from "@lastro/shared";
import { boundFiles, commitInfo, fileHashes, fileLines, selectionWarnings, testBlocks, treeHash, verify, type RunReport } from "@lastro/runner";
import type { LastroClient } from "../api/client";
import { VerifyReuse } from "./verify-reuse";

interface Plan {
  config: unknown;
  requirements: { code: string; type: string; touches: string[]; status: string; testFiles: string[]; tests?: string[]; examples?: { given: string; expect: string }[] }[];
  /** Tests whose last pass took long (tests.slow_seconds): a verify leaves them out unless asked. */
  slowTests?: { ref: string; seconds: number }[];
}

export interface VerifyOptions {
  /** Run the slow tests too (CI always does). */
  slow?: boolean;
  /** Run requirements again even when nothing they are bound to changed since they last passed. */
  force?: boolean;
  /** Measure coverage (tests.strict and CI always do). */
  coverage?: boolean;
}

export interface GateState {
  pass: boolean;
  agentCanFix: string[];
  /** Only blocking questions: what waits for the dev. */
  askDev: string[];
  /** Suggestions that hold nothing (tests.strict off). */
  advice?: string[];
  status?: string;
}

export interface VerifyOutcome {
  /** Null when nothing had to run: every requirement asked was unchanged since it last passed. */
  runId: string | null;
  status: string;
  gates: Record<string, GateState>;
  /** Requirements already done that a test failing in this run took back. */
  reopened?: string[];
  report: RunReport;
  /** Verified requirements not run again: nothing they are bound to changed since they last passed. */
  unchanged: string[];
  /** Slow tests left out of this run, their last pass standing. */
  leftOut: { ref: string; seconds: number }[];
  /** Test commands that run more than the requirements' tests. */
  warnings: string[];
}

const emptyReport = (root: string, trigger: RunReport["trigger"]): RunReport => ({
  trigger, ...commitInfo(root), environment: {}, startedAt: new Date().toISOString(), durationMs: 0, stages: [], trees: {}, testFiles: {}, testFileLines: {}, testBlocks: {},
});

const passedBefore = (status: string): GateState => ({ pass: true, agentCanFix: [], askDev: [], status, advice: ["unchanged since it last passed: not run again (--force runs it)"] });

/**
 * Runs the stages of the requirements on this machine and records the run on the server: one requirement, a
 * batch of them (each stage runs once for all), or everything in building. Only the requirements' own tests run,
 * without the slow ones, coverage only when it counts, and a verified requirement nothing changed under is not
 * run again.
 */
export async function runVerify(client: LastroClient, root: string, project: string, codes: string | string[] | undefined, trigger: RunReport["trigger"], options: VerifyOptions = {}): Promise<VerifyOutcome> {
  const wanted = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => c.toUpperCase());
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan${wanted.length ? `?codes=${encodeURIComponent(wanted.join(","))}` : ""}`);
  const config = projectConfigSchema.parse(plan.config);
  const targets = wanted.length ? plan.requirements.filter((r) => wanted.includes(r.code)) : plan.requirements.filter((r) => r.status !== "verified");
  const missing = wanted.filter((c) => !targets.some((r) => r.code === c));
  if (missing.length) throw new Error(`${missing.join(", ")} not found`);
  if (targets.length === 0) throw new Error("nothing in building: start a requirement first");
  const reuse = new VerifyReuse(root);
  const unchanged = options.force ? [] : targets.filter((r) => reuse.unchanged(r, config));
  const toRun = targets.filter((r) => !unchanged.includes(r));
  const kept = Object.fromEntries(unchanged.map((r) => [r.code, passedBefore(r.status)]));
  const stageNames = toRun.flatMap((r) => [...config.global_flow, ...(config.types[r.type]?.flow ?? [])]).map((s) => (typeof s === "string" ? s : (s.run ?? "")));
  const warnings = selectionWarnings(config, stageNames);
  const base = { unchanged: unchanged.map((r) => r.code), warnings };
  if (toRun.length === 0) return { runId: null, status: "passed", gates: kept, report: emptyReport(root, trigger), leftOut: [], ...base };
  const all = trigger === "ci" || options.slow;
  const leaveOut = new Map(all ? [] : (plan.slowTests ?? []).map((t) => [t.ref, t.seconds]));
  const report = await verify(root, config, toRun, trigger, { leaveOut, coverage: !!options.coverage || config.tests.strict || trigger === "ci" });
  const saved = await client.post<{ runId: string; status: string; gates: Record<string, GateState>; reopened?: string[] }>(`/projects/${project}/runs`, report);
  reuse.remember(toRun.filter((r) => saved.gates[r.code]?.pass), toRun.filter((r) => !saved.gates[r.code]?.pass).map((r) => r.code), config);
  const ranTests = new Set(toRun.flatMap((r) => r.tests ?? []));
  const leftOut = (plan.slowTests ?? []).filter((t) => leaveOut.has(t.ref) && ranTests.has(t.ref));
  return { ...saved, gates: { ...saved.gates, ...kept }, report, leftOut, ...base };
}

/** Fingerprints the touched files of every active requirement and asks the server for the gate. */
export async function runGate(client: LastroClient, root: string, project: string) {
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan`);
  const trees = Object.fromEntries(plan.requirements.map((r) => [r.code, treeHash(root, boundFiles(r))]));
  const files = plan.requirements.flatMap((r) => r.testFiles);
  const tests = plan.requirements.flatMap((r) => r.tests ?? []);
  const body = { trees, commit: commitInfo(root).commit, testFiles: fileHashes(root, files), testFileLines: fileLines(root, files), testBlocks: testBlocks(root, tests) };
  return client.post<{ pass: boolean; requirements: Record<string, GateState> }>(`/projects/${project}/gate`, body);
}

export const triggerFromEnv = (): RunReport["trigger"] => (process.env.CI ? "ci" : "dev");
