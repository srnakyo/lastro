import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { projectConfigSchema, testFile, testLevel, type ProjectConfig } from "@lastro/shared";
import { mergeResults, verify } from "@lastro/runner";
import type { LastroClient } from "../api/client";

interface Plan {
  config: unknown;
  requirements: { code: string; type: string }[];
}

const git = (cwd: string, args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** Only the stages that run tests (they write a JUnit report): lint or a build on the old commit proves nothing. */
function testStagesOnly(config: ProjectConfig, type: string): ProjectConfig {
  const runsTests = (stage: unknown) => {
    const name = typeof stage === "string" ? stage : (stage as { run?: string }).run;
    return !!name && !!config.commands[name]?.report?.junit;
  };
  const flow = (config.types[type]?.flow ?? []).filter(runsTests);
  return { ...config, global_flow: config.global_flow.filter(runsTests), types: { ...config.types, [type]: { ...config.types[type], required: [], flow, tests: { levels: [] } } } };
}

export interface Proof {
  commit: string;
  failed: string[];
  passed: string[];
  notRun: string[];
  runId: string | null;
}

/** Where to prove: an earlier commit, or this one with the files of the behavior taken out (back to `at`, or deleted). */
export interface ProofTarget {
  at?: string;
  without?: string[];
}

type View = { type: string; touches: string[]; criteria: { code: string; tests: { testRef: string }[] }[]; history: { toStatus: string; createdAt: string }[] };

/**
 * Where to prove a requirement when nobody says: its own source files (what it touches, not its tests), back to
 * how they were when it started building. Code written before that needs an explicit --at.
 */
function autoTarget(root: string, view: View, levels: Record<string, string[]>): Required<ProofTarget> {
  const started = view.history.find((h) => h.toStatus === "building")?.createdAt;
  if (!started) throw new Error("this requirement never started building: say --at <commit before the code>");
  const at = git(root, ["rev-list", "-1", `--before=${started}`, "HEAD"]);
  if (!at) throw new Error(`no commit before ${started}: say --at <commit before the code>`);
  const without = view.touches.filter((f) => CODE.test(f) && testLevel(f, levels) === null && existsSync(join(root, f)));
  if (without.length === 0) throw new Error("this requirement touches no source file: say --without <files of the behavior>");
  return { at, without };
}

const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|py|php|go|rb|java|kt|cs|rs|swift|dart|sql)$/;

/** Takes the behavior out of the worktree: each file back to its version at `at`, or deleted when it was not there. */
function takeOut(root: string, dir: string, files: string[], at: string | undefined) {
  for (const file of files) {
    const path = join(dir, file);
    let before: string | null = null;
    if (at) {
      try {
        before = execFileSync("git", ["show", `${at}:${file}`], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString();
      } catch {
        before = null;
      }
    }
    if (before === null) rmSync(path, { force: true, recursive: true });
    else writeFileSync(path, before);
  }
}

/**
 * Runs a criterion's tests, as they are now, without the code they test, in a throwaway git worktree: on an
 * earlier commit where that code did not exist yet, or on this commit with the files of that behavior taken
 * out (`without`), when the code and its tests came in together. Failing there is the red those tests could not
 * show first, recorded as a proof run; passing there means they do not check that code.
 */
type ProofStage = Awaited<ReturnType<typeof verify>>["stages"][number];

/** The proved tests that did not run, as failures of the first failed stage: they did not build without the code. */
function withUnbuilt(stages: ProofStage[], notRun: string[], broken: boolean, commit: string): ProofStage[] {
  const first = broken ? stages.findIndex((s) => s.status !== "passed") : -1;
  return stages.map((s, i) => (i === first ? { ...s, results: [...s.results, ...notRun.map((ref) => ({ ref, file: testFile(ref), name: ref.split("::").slice(1).join("::"), status: "failed" as const, durationMs: 0, message: `did not build at ${commit} without the code` }))] } : s));
}

export async function proveAtCommit(client: LastroClient, root: string, project: string, code: string, criterion: string | null, given: ProofTarget): Promise<Proof & { target: Required<ProofTarget> }> {
  const plan = await client.get<Plan>(`/projects/${project}/verify-plan?code=${encodeURIComponent(code)}`);
  const view = await client.get<View>(`/projects/${project}/requirements/${code}`);
  const projectConfig = projectConfigSchema.parse(plan.config);
  const target = given.at || given.without?.length ? { at: given.at ?? "", without: given.without ?? [] } : autoTarget(root, view, projectConfig.tests.levels);
  const without = target.without;
  const tests = view.criteria.filter((c) => !criterion || c.code === criterion).flatMap((c) => c.tests.map((t) => t.testRef));
  if (tests.length === 0) throw new Error(`${code}${criterion ? ` ${criterion}` : ""} has no linked test to prove`);
  const commit = git(root, ["rev-parse", "--short", without.length ? "HEAD" : target.at || "HEAD"]);
  const dir = mkdtempSync(join(tmpdir(), "lastro-proof-"));
  git(root, ["worktree", "add", "--detach", dir, commit]);
  try {
    const files = [...new Set(tests.map(testFile))];
    for (const file of files) {
      if (!existsSync(join(root, file))) continue;
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      copyFileSync(join(root, file), join(dir, file));
    }
    takeOut(root, dir, without, target.at || undefined);
    const config = testStagesOnly(projectConfig, view.type);
    const report = await verify(dir, config, [{ code, type: view.type, touches: [], testFiles: files, tests }], "agent");
    const ran = report.stages.filter((s) => s.results.length > 0 || s.status !== "passed");
    // A stage that failed without a result for a proved test could not build it (a Go package, a TypeScript file
    // that imports what is not there yet): that is the code missing, which is the point, even when the stage ran
    // other packages that did build.
    const broken = ran.some((s) => s.status !== "passed");
    // Only the criterion's tests: the suite may run others (a script that adds packages), which are nobody's red.
    const stages = ran.map((s) => ({ ...s, results: s.results.filter((r) => tests.includes(r.ref)) }));
    const results = new Map(mergeResults(stages.flatMap((s) => s.results)).map((r) => [r.ref, r.status] as const));
    const failed = tests.filter((t) => results.get(t) === "failed" || results.get(t) === "error");
    const notRun = tests.filter((t) => !results.has(t));
    const red = broken ? [...failed, ...notRun] : failed;
    let runId: string | null = null;
    if (red.length) {
      const saved = await client.post<{ runId: string }>(`/projects/${project}/runs`, {
        ...report, commit, branch: null, dirty: true, trees: {}, stages: withUnbuilt(stages, notRun, broken, commit),
        proof: { requirement: code, criterion, at: commit, without },
      });
      runId = saved.runId;
    }
    return { commit, failed: red, passed: tests.filter((t) => results.get(t) === "passed"), notRun: broken ? [] : notRun, runId, target };
  } finally {
    git(root, ["worktree", "remove", "--force", dir]);
  }
}
