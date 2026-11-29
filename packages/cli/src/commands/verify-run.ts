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
  needsPerson: string[];
  status?: string;
}

export interface VerifyOutcome {
  runId: string;
  status: string;
  gates: Record<string, GateState>;
  report: RunReport;
}

const query = (code?: string) => (code ? `?code=${encodeURIComponent(code)}` : "");

/**
 * Runs the stages of the requirements on this machine and records the run on the server: one requirement, a
 * batch of them (each stage runs once for all), or everything in building.
 */
export async function runVerify(client: LastroClient, root: string, project: string, codes: string | string[] | undefined, trigger: RunReport["trigger"]): Promise<VerifyOutcome> {
  const wanted = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((c) => c.toUpperCase());
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan${wanted.length === 1 ? query(wanted[0]) : ""}`);
  const config = projectConfigSchema.parse(plan.config);
  const targets = wanted.length ? plan.requirements.filter((r) => wanted.includes(r.code)) : plan.requirements.filter((r) => r.status !== "verified");
  const missing = wanted.filter((c) => !targets.some((r) => r.code === c));
  if (missing.length) throw new Error(`${missing.join(", ")} not found, or not building nor verified: start it first`);
  if (targets.length === 0) throw new Error("nothing in building: start a requirement first");
  const report = await verify(root, config, targets, trigger);
  const saved = await client.post<{ runId: string; status: string; gates: Record<string, GateState> }>(`/projects/${project}/runs`, report);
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
