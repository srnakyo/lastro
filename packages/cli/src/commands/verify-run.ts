import { projectConfigSchema } from "@lastro/shared";
import { boundFiles, commitInfo, fileHashes, fileLines, selectionWarnings, testBlocks, treeHash, verify, type RunReport } from "@lastro/runner";
import type { LastroClient } from "../api/client";
import { VerifyMemory, type PlannedRequirement } from "./verify-memory";

interface Plan {
  config: unknown;
  requirements: (PlannedRequirement & { testFiles: string[]; examples?: { given: string; expect: string }[] })[];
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
  /** Add what changed since it last ran to the requirements named (no requirement named: only what changed). */
  changed?: boolean;
  /** Every active requirement, changed or not (before a delivery). */
  all?: boolean;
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
  /** The requirements a verify of what changed took, and the shared files that pulled the most of them in. */
  block?: { codes: string[]; shared: { file: string; requirements: number }[] };
}

const emptyReport = (root: string, trigger: RunReport["trigger"]): RunReport => ({
  trigger, ...commitInfo(root), environment: {}, startedAt: new Date().toISOString(), durationMs: 0, stages: [], trees: {}, testFiles: {}, testFileLines: {}, testBlocks: {},
});

const passedBefore = (status: string): GateState => ({ pass: true, agentCanFix: [], askDev: [], status, advice: ["unchanged since it last passed: not run again (--force runs it)"] });

/**
 * Runs the stages of the requirements on this machine and records the run on the server: the ones named, or,
 * with none named, the block of what changed (every active requirement whose code, tests or flow changed since it
 * last ran, the verified ones a shared file pulls in included), each stage once for all. Only their own tests run,
 * without the slow ones, coverage only when it counts, and a named requirement verified with nothing changed is
 * not run again.
 */
export async function runVerify(client: LastroClient, root: string, project: string, codes: string | string[] | undefined, trigger: RunReport["trigger"], options: VerifyOptions = {}): Promise<VerifyOutcome> {
  const wanted = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => c.toUpperCase());
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan`);
  const config = projectConfigSchema.parse(plan.config);
  const named = await namedRequirements(client, project, plan, wanted);
  const memory = new VerifyMemory(root);
  const blockOf = options.all ? plan.requirements : options.changed || wanted.length === 0 ? memory.block(plan.requirements, config) : [];
  const targets = [...named, ...blockOf.filter((r) => !named.some((n) => n.code === r.code))];
  // Named and already verified with nothing changed: its last pass stands. What changed always runs.
  const unchanged = options.force || options.all ? [] : named.filter((r) => memory.unchanged(r, config));
  const toRun = targets.filter((r) => !unchanged.includes(r));
  const kept = Object.fromEntries(unchanged.map((r) => [r.code, passedBefore(r.status)]));
  const stageNames = toRun.flatMap((r) => [...config.global_flow, ...(config.types[r.type]?.flow ?? [])]).map((s) => (typeof s === "string" ? s : (s.run ?? "")));
  const warnings = selectionWarnings(config, stageNames);
  const block = wanted.length === 0 || options.changed ? { codes: blockOf.map((r) => r.code), shared: blockOf.length > BIG_BLOCK ? memory.sharedChanges(blockOf) : [] } : undefined;
  const base = { unchanged: unchanged.map((r) => r.code), warnings, ...(block ? { block } : {}) };
  if (toRun.length === 0) return { runId: null, status: "passed", gates: kept, report: emptyReport(root, trigger), leftOut: [], ...base };
  const all = trigger === "ci" || options.slow;
  const leaveOut = new Map(all ? [] : (plan.slowTests ?? []).map((t) => [t.ref, t.seconds]));
  const report = await verify(root, config, toRun, trigger, { leaveOut, coverage: !!options.coverage || config.tests.strict || trigger === "ci" });
  const saved = await client.post<{ runId: string; status: string; gates: Record<string, GateState>; reopened?: string[] }>(`/projects/${project}/runs`, report);
  memory.remember(toRun.map((r) => ({ requirement: r, passed: saved.gates[r.code]?.pass ?? false })), config);
  const ranTests = new Set(toRun.flatMap((r) => r.tests ?? []));
  const leftOut = (plan.slowTests ?? []).filter((t) => leaveOut.has(t.ref) && ranTests.has(t.ref));
  return { ...saved, gates: { ...saved.gates, ...kept }, report, leftOut, ...base };
}

/** Past this many requirements, a verify of what changed says which shared files pulled them in. */
const BIG_BLOCK = 30;

/** The requirements named, whatever their status (a specified one is verified for its first, red run). */
async function namedRequirements(client: LastroClient, project: string, plan: Plan, wanted: string[]) {
  if (wanted.length === 0) return [];
  const active = plan.requirements.filter((r) => wanted.includes(r.code));
  const rest = wanted.filter((c) => !active.some((r) => r.code === c));
  const others = rest.length ? (await client.get<Plan>(`/projects/${project}/verify-plan?codes=${encodeURIComponent(rest.join(","))}`)).requirements : [];
  const found = [...active, ...others];
  const missing = wanted.filter((c) => !found.some((r) => r.code === c));
  if (missing.length) throw new Error(`${missing.join(", ")} not found`);
  return found;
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
