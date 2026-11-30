import { projectConfigSchema } from "@lastro/shared";
import { boundFiles, commitInfo, fileHashes, fileLines, testBlocks, treeHash, verify, type RunReport } from "@lastro/runner";
import type { LastroClient } from "../api/client";

interface Plan {
  config: unknown;
  requirements: { code: string; type: string; touches: string[]; status: string; testFiles: string[]; tests?: string[]; examples?: { given: string; expect: string }[] }[];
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
  runId: string;
  status: string;
  gates: Record<string, GateState>;
  /** Requirements already done that a test failing in this run took back. */
  reopened?: string[];
  report: RunReport;
}


/**
 * Runs the stages of the requirements on this machine and records the run on the server: one requirement, a
 * batch of them (each stage runs once for all), or everything in building.
 */
export async function runVerify(client: LastroClient, root: string, project: string, codes: string | string[] | undefined, trigger: RunReport["trigger"]): Promise<VerifyOutcome> {
  const wanted = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => c.toUpperCase());
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan${wanted.length ? `?codes=${encodeURIComponent(wanted.join(","))}` : ""}`);
  const config = projectConfigSchema.parse(plan.config);
  const targets = wanted.length ? plan.requirements.filter((r) => wanted.includes(r.code)) : plan.requirements.filter((r) => r.status !== "verified");
  const missing = wanted.filter((c) => !targets.some((r) => r.code === c));
  if (missing.length) throw new Error(`${missing.join(", ")} not found`);
  if (targets.length === 0) throw new Error("nothing in building: start a requirement first");
  const report = await verify(root, config, targets, trigger);
  const saved = await client.post<{ runId: string; status: string; gates: Record<string, GateState>; reopened?: string[] }>(`/projects/${project}/runs`, report);
  return { ...saved, report };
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
