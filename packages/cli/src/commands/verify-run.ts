import { projectConfigSchema } from "@lastro/shared";
import { boundFiles, commitInfo, discoverTests, fileHashes, fileLines, selectionWarnings, testBlocks, treeHash, verify, type RunReport } from "@lastro/runner";
import { OfflineError, type LastroClient } from "../api/client";
import { Outbox, PlanCache } from "./outbox";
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
  /**
   * A review run, before a merge: the commands' review form (the whole project), the review-only commands, the
   * slow tests and coverage, for the requirements named (a delivery's, DLV-…) or every active one.
   */
  review?: boolean;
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
  /** The server was down: the run is kept and sent when it answers; the gates are this machine's view. */
  offline?: boolean;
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
export async function runVerify(client: LastroClient, root: string, project: string, codes: string | string[] | undefined, trigger: RunReport["trigger"], given: VerifyOptions = {}): Promise<VerifyOutcome> {
  const outbox = new Outbox(root);
  const { plan, offline } = await new PlanCache(root).load<Plan>(client, project, `/projects/${project}/verify-plan`);
  // Runs kept while the server was down go first, so the server sees them in order.
  if (!offline && outbox.pending().length) await outbox.flush(client);
  const wanted = offline ? namedCodes(codes) : await expandDeliveries(client, project, namedCodes(codes));
  // A review proves everything asked again, the slow tests and coverage included.
  const options: VerifyOptions = given.review ? { ...given, force: true, slow: true, coverage: true, all: wanted.length === 0 } : given;
  const config = projectConfigSchema.parse(plan.config);
  const named = offline ? plan.requirements.filter((r) => wanted.includes(r.code)) : await namedRequirements(client, project, plan, wanted);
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
  const report = await verify(root, config, withDiscovered(root, config, toRun), trigger, { leaveOut, coverage: !!options.coverage || config.tests.strict || trigger === "ci", review: !!options.review || trigger === "ci" });
  const saved = await sendRun(client, outbox, project, report, offline);
  memory.remember(toRun.map((r) => ({ requirement: r, passed: saved.gates[r.code]?.pass ?? false })), config);
  const ranTests = new Set(toRun.flatMap((r) => r.tests ?? []));
  const leftOut = (plan.slowTests ?? []).filter((t) => leaveOut.has(t.ref) && ranTests.has(t.ref));
  return { ...saved, gates: { ...saved.gates, ...kept }, report, leftOut, ...base };
}

/**
 * Each requirement with the test files that name it ("… (REQ-XXXXX AC-1)") but are not linked yet: they run
 * now, and the server links their tests by name when it records the run. Nobody has to link them by hand.
 */
function withDiscovered<T extends PlannedRequirement & { testFiles: string[] }>(root: string, config: ReturnType<typeof projectConfigSchema.parse>, reqs: T[]): T[] {
  const found = discoverTests(root, config.tests.levels, reqs.map((r) => r.code));
  return reqs.map((r) => {
    const extra = (found.get(r.code) ?? []).filter((f) => !r.testFiles.includes(f));
    return extra.length ? { ...r, discovered: extra } : r;
  });
}

const namedCodes = (codes: string | string[] | undefined) => (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => c.toUpperCase());

type Saved = { runId: string | null; status: string; gates: Record<string, GateState>; reopened?: string[]; offline?: boolean };

/** Records the run; with the server down, keeps it for later and judges it here, by its stages. */
async function sendRun(client: LastroClient, outbox: Outbox, project: string, report: RunReport, offline: boolean): Promise<Saved> {
  if (!offline) {
    try {
      return await client.post<Saved>(`/projects/${project}/runs`, report);
    } catch (error) {
      if (!(error instanceof OfflineError)) throw error;
    }
  }
  outbox.keep(project, report);
  return { runId: null, offline: true, ...localGates(report) };
}

/** The gate as this machine sees a run: a requirement passes when every stage it ran passed. */
export function localGates(report: RunReport): { status: string; gates: Record<string, GateState> } {
  const gates: Record<string, GateState> = {};
  for (const s of report.stages) {
    if (!s.requirement) continue;
    const g = gates[s.requirement] ?? { pass: true, agentCanFix: [], askDev: [], advice: ["the server is down: judged here, by the stages; the run is sent when it answers"] };
    if (s.status !== "passed") g.agentCanFix.push(`${s.stage}${s.condition ? ` · ${s.condition}` : ""} ${s.status}`);
    g.pass = g.agentCanFix.length === 0;
    gates[s.requirement] = g;
  }
  return { status: Object.values(gates).every((g) => g.pass) ? "passed" : "failed", gates };
}

/** A delivery named (DLV-…) stands for its requirements. */
async function expandDeliveries(client: LastroClient, project: string, codes: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const code of codes) {
    if (!code.startsWith("DLV-")) out.push(code);
    else out.push(...(await client.get<{ items: { code: string }[] }>(`/projects/${project}/deliveries/${code}`)).items.map((i) => i.code));
  }
  return [...new Set(out)];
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
