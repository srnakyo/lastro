import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { needsTestQuality, testFile, testLevel, type ProjectConfig } from "@lastro/shared";
import { runCommand } from "./exec";
import { commitInfo, fileHashes, fileLines, treeHash } from "./git";
import { mergeResults, parseJunit, type TestCaseResult } from "./junit";
import { planStages } from "./plan";
import { qualityStage, readCoverage } from "./quality";
import { namedPattern } from "./discover";
import { fillCommand, pickTests, selectionFor, selects, touchedFor, usesTouched, type Discovered } from "./selection";
import { testBlocks } from "./test-blocks";
import { parseSarif, type Finding } from "./sarif";

export interface RequirementToVerify {
  code: string;
  type: string;
  touches: string[];
  /** Files of the tests linked to its criteria and of its incidents' regression tests. */
  testFiles?: string[];
  /**
   * The tests linked to its criteria and its incidents' regression tests ("file::test name"): a shared suite is
   * judged for it by these.
   */
  tests?: string[];
  /** The requester's examples, checked against the test files when the project asks. */
  examples?: { given: string; expect: string }[];
  /** Test files that name it in their tests ("(REQ-… AC-n)") but are not linked yet: they run, and the run links them. */
  discovered?: string[];
}

export interface StageRun {
  requirement: string | null;
  stage: string;
  condition: string | null;
  command: string | null;
  exitCode: number | null;
  status: "passed" | "failed" | "error";
  durationMs: number;
  output: string;
  /** The environment the condition added. */
  env: Record<string, string>;
  results: TestCaseResult[];
  findings: Finding[];
}

export interface RunReport {
  trigger: "dev" | "agent" | "ci";
  commit: string | null;
  branch: string | null;
  dirty: boolean;
  environment: Record<string, string>;
  startedAt: string;
  durationMs: number;
  stages: StageRun[];
  trees: Record<string, string>;
  testFiles: Record<string, string>;
  /** Line fingerprints of the test files: a sealed file that only grew keeps its seal. */
  testFileLines: Record<string, string[]>;
  /** Line fingerprints of each linked test's own block: its seal covers that test, not the whole file. */
  testBlocks: Record<string, string[]>;
  /** A review run: the commands' review form, the slow tests, coverage. */
  review?: boolean;
}

export interface VerifyRunOptions {
  /** A review run: each command's `review` form runs (the whole project), and the review-only commands too. */
  review?: boolean;
  /** Slow tests to leave out, by ref, with how long their last pass took: they are reported skipped, their last pass stands. */
  leaveOut?: Map<string, number>;
  /** Whether coverage counts in this run (tests.strict, CI or asked): commands see LASTRO_COVERAGE=1, else 0. */
  coverage?: boolean;
}

/** A slow test left out of this run: skipped, so the gate keeps its latest real result. */
const leftOut = (ref: string, seconds: number): TestCaseResult => ({
  ref, file: testFile(ref), name: ref.split("::").slice(1).join("::"), status: "skipped", durationMs: 0,
  message: `slow test (${seconds} s): left out of this verify, its last pass stands; lastro verify --slow runs it`,
});

function readReport(cwd: string, path: string | undefined, parse: (text: string) => unknown[]): unknown[] {
  if (!path) return [];
  const file = join(cwd, path);
  if (!existsSync(file)) return [];
  const items = parse(readFileSync(file, "utf8"));
  return items;
}

/** A stage with nothing to run for these requirements: its command selects tests and none of theirs is at its level. */
const nothingToRun = (name: string, condition: string | null, env: Record<string, string>, why = "no linked test for this stage: not run"): Omit<StageRun, "requirement"> => ({
  stage: name, condition, command: null, exitCode: null, status: "passed", durationMs: 0, output: why, results: [], findings: [], env,
});

/** What a stage runs: its review form in a review run; while building, its own run, on what was touched. */
function commandLine(cwd: string, command: ProjectConfig["commands"][string], selection: ReturnType<typeof selectionFor> | null, touched: string[], review: boolean): string | null {
  if (review && command.review) return command.review;
  const files = usesTouched(command) ? touchedFor(cwd, command, touched) : [];
  if (usesTouched(command) && files.length === 0) return null;
  return selection || files.length ? fillCommand(command.run, { ...(selection ?? { files: [], dirs: [], names: [] }), touched: files }) : command.run;
}

/**
 * Runs one stage, once, for the linked tests of the requirements that need it (when its command selects tests),
 * without the slow ones: those are reported skipped.
 */
async function runStage(cwd: string, config: ProjectConfig, name: string, condition: string | null, scope: { tests: string[]; touched: string[]; discovered: Discovered }, options: VerifyRunOptions = {}): Promise<Omit<StageRun, "requirement">> {
  const command = config.commands[name];
  const cond = condition ? config.conditions[condition] : undefined;
  const conditionEnv = cond?.env ?? {};
  const tests = scope.tests;
  if (!command) return { stage: name, condition, command: null, exitCode: null, status: "error", durationMs: 0, output: `no command named ${name} in lastro.yml`, results: [], findings: [], env: conditionEnv };
  if (command.when === "review" && !options.review) return nothingToRun(name, condition, conditionEnv, "runs in a review run only (lastro verify --review): not run while building");
  const leave = options.leaveOut ?? new Map<string, number>();
  const slow = selects(command) ? pickTests(command, config.tests.levels, tests).filter((ref) => leave.has(ref)) : [];
  const skipped = slow.map((ref) => leftOut(ref, leave.get(ref) ?? 0));
  const selection = selects(command) ? selectionFor(command, config.tests.levels, tests.filter((ref) => !leave.has(ref)), scope.discovered) : null;
  const whole = !!(options.review && command.review);
  if (!whole && selection && selection.files.length === 0) return { ...nothingToRun(name, condition, conditionEnv), results: skipped };
  const line = commandLine(cwd, command, selection, scope.touched, !!options.review);
  if (line === null) return nothingToRun(name, condition, conditionEnv, "none of the files this stage checks was touched: not run");
  const where = command.dir ? join(cwd, command.dir) : cwd;
  const env = { ...(command.env ?? {}), ...(cond?.env ?? {}), ...(condition ? { LASTRO_CONDITION: condition } : {}), LASTRO_COVERAGE: options.coverage ? "1" : "0" };
  for (const report of [command.report?.junit, command.report?.sarif]) if (report) rmSync(join(cwd, report), { force: true });
  if (cond?.setup) {
    const setup = await runCommand(cond.setup, cwd, env);
    // A condition that cannot be set up fails its stage, with the setup output; the other conditions still run.
    if (setup.exitCode !== 0) return { stage: name, condition, command: cond.setup, exitCode: setup.exitCode, status: "failed", durationMs: setup.durationMs, output: `setup failed\n${setup.output}`, results: [], findings: [], env: conditionEnv };
  }
  const run = await runCommand(line, where, env);
  const ran = mergeResults(readReport(cwd, command.report?.junit, (xml) => parseJunit(xml, { root: cwd, prefix: command.report?.junit_prefix })) as TestCaseResult[]);
  const results = [...ran, ...skipped.filter((t) => !ran.some((r) => r.ref === t.ref))];
  const findings = readReport(cwd, command.report?.sarif, parseSarif) as Finding[];
  const failed = run.exitCode !== 0 || results.some((r) => r.status === "failed" || r.status === "error") || findings.some((f) => f.level === "error");
  return { stage: name, condition, command: line, exitCode: run.exitCode, status: failed ? "failed" : "passed", durationMs: run.durationMs, output: run.output, results, findings, env: conditionEnv };
}

/**
 * A suite several requirements share, judged for one of them: by its own linked tests when the suite reports
 * test results, so a failing test of another requirement does not fail it; by the exit code otherwise (a lint,
 * a build, a suite that wrote no report). Error findings fail it either way. A suite that exited with an error
 * and has no result for one of the requirement's own tests at its level fails it too: that test did not build
 * (a Go package, a file importing what is not there), even if the suite's other packages ran.
 */
export function stageFor(stage: Omit<StageRun, "requirement">, req: RequirementToVerify, config?: ProjectConfig): Omit<StageRun, "requirement"> {
  const command = config?.commands[stage.stage];
  // The stage ran for other requirements' tests; this one has none at its level.
  if (config && command && selects(command) && selectionFor(command, config.tests.levels, req.tests ?? [], discoveredOf([req])).files.length === 0) return nothingToRun(stage.stage, stage.condition, stage.env);
  if (stage.results.length === 0 || !req.tests?.length) return stage;
  const own = new Set(req.tests);
  const reported = new Set(stage.results.map((r) => r.ref));
  const mine = config && command ? ownTestsAt(config, stage.stage, req.tests) : [];
  const unbuilt = stage.exitCode !== null && stage.exitCode !== 0 && mine.some((ref) => !reported.has(ref));
  const failed = unbuilt || stage.results.some((r) => own.has(r.ref) && (r.status === "failed" || r.status === "error")) || stage.findings.some((f) => f.level === "error");
  const results = command && selects(command) ? ownResults(stage.results, req) : stage.results;
  return { ...stage, results, status: failed ? "failed" : "passed" };
}

/**
 * A command that picks its tests ran, in one go, the tests of every requirement of the batch: each requirement
 * keeps the results of its own, linked or named after it, so a failure is never shown under another one.
 */
function ownResults(results: TestCaseResult[], req: RequirementToVerify): TestCaseResult[] {
  const own = new Set(req.tests ?? []);
  const named = new RegExp(namedPattern(req.code));
  return results.filter((r) => own.has(r.ref) || named.test(r.name));
}

/**
 * A requirement's tests a stage runs, under its folder: the ones at its level; for a command with no level (a
 * whole suite), the ones at any level no other command runs, so a suite never answers for the screen tests.
 */
function ownTestsAt(config: ProjectConfig, name: string, tests: string[]): string[] {
  const command = config.commands[name];
  if (!command) return [];
  const others = new Set(Object.entries(config.commands).flatMap(([other, c]) => (other !== name && c.level ? [c.level] : [])));
  const dir = command.dir ? `${command.dir.replace(/\/+$/, "")}/` : "";
  return tests.filter((ref) => {
    const level = testLevel(ref, config.tests.levels);
    return (command.level ? level === command.level : !level || !others.has(level)) && testFile(ref).startsWith(dir);
  });
}

/** The unlinked test files of these requirements, and the name patterns that pick their tests. */
function discoveredOf(reqs: RequirementToVerify[]): Discovered {
  const own = reqs.filter((r) => r.discovered?.length);
  return { files: [...new Set(own.flatMap((r) => r.discovered ?? []))], patterns: own.map((r) => namedPattern(r.code)) };
}

/** The files a requirement's evidence is bound to: what it touches, or its test files until it touches anything. */
export const boundFiles = (r: RequirementToVerify) => (r.touches.length ? r.touches : (r.testFiles ?? []));

/**
 * Runs every automatic stage each requirement needs, once per stage and condition, and builds the report. A
 * command that names the tests ({files}, {dirs}, {names}) runs only the linked tests of these requirements.
 */
export async function verify(cwd: string, config: ProjectConfig, requirements: RequirementToVerify[], trigger: RunReport["trigger"], options: VerifyRunOptions = {}): Promise<RunReport> {
  const started = Date.now();
  const plans = requirements.map((req) => ({ req, stages: planStages(config, req.type).filter((s) => s.kind === "command") }));
  const keyOf = (s: { stage: string; condition: string | null }) => `${s.stage}|${s.condition ?? ""}`;
  const of = (key: string) => plans.filter((p) => p.stages.some((s) => keyOf(s) === key));
  const scopeOf = (key: string) => ({ tests: of(key).flatMap((p) => p.req.tests ?? []), touched: of(key).flatMap((p) => [...p.req.touches, ...(p.req.testFiles ?? [])]), discovered: discoveredOf(of(key).map((p) => p.req)) });
  const done = new Map<string, Omit<StageRun, "requirement">>();
  const stages: StageRun[] = [];
  for (const { req, stages: planned } of plans) {
    for (const s of planned) {
      const key = keyOf(s);
      if (!done.has(key)) done.set(key, await runStage(cwd, config, s.stage, s.condition, scopeOf(key), options));
      stages.push({ requirement: req.code, ...stageFor(done.get(key) as Omit<StageRun, "requirement">, req, config) });
    }
  }
  // After the commands, so the coverage report they write is there to read. Coverage counts only when asked for:
  // otherwise the commands did not measure it, and the quality stage checks the rest.
  const measured = options.coverage ?? true;
  const coverage = measured ? readCoverage(cwd, config) : null;
  for (const req of requirements) if (needsTestQuality(config, req.type)) stages.push({ requirement: req.code, ...qualityStage(cwd, config, req, coverage, measured) });
  return {
    trigger, ...commitInfo(cwd), environment: { node: process.version, platform: process.platform },
    startedAt: new Date(started).toISOString(), durationMs: Date.now() - started, stages,
    trees: Object.fromEntries(requirements.map((r) => [r.code, treeHash(cwd, boundFiles(r))])),
    testFiles: fileHashes(cwd, requirements.flatMap((r) => r.testFiles ?? [])),
    testFileLines: fileLines(cwd, requirements.flatMap((r) => r.testFiles ?? [])),
    testBlocks: testBlocks(cwd, requirements.flatMap((r) => r.tests ?? [])),
    ...(options.review ? { review: true } : {}),
  };
}
