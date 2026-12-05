import { describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverTests, verify } from "@lastro/runner";
import { projectConfigSchema } from "@lastro/shared";
import { fillCommand, selectionFor, touchedFor } from "../../packages/runner/src/selection";

/** Records the arguments it got, and passes. */
const ECHO = `echo "$*" >> calls.txt\n`;

const repo = () => {
  const dir = mkdtempSync(join(tmpdir(), "lastro-build-"));
  writeFileSync(join(dir, "run.sh"), ECHO);
  return dir;
};
const calls = (dir: string) => readFileSync(join(dir, "calls.txt"), "utf8").trim().split("\n");

describe("a verify while building runs on what was touched (REQ-F4ST2)", () => {
  const config = projectConfigSchema.parse({
    project: "p",
    commands: { lint: { run: "sh run.sh {touched}", match: ["**/*.ts"], review: "sh run.sh everything" }, e2e: { run: "sh run.sh full-e2e", when: "review" } },
    types: { behavior: { flow: ["lint", "e2e"] } },
  });

  it("lints only the requirement's touched files that still exist, as its globs keep them", async () => {
    const dir = repo();
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/a.ts"), "");
    writeFileSync(join(dir, "src/b.css"), "");
    const req = { code: "REQ-A", type: "behavior", touches: ["src/a.ts", "src/b.css", "src/gone.ts"], testFiles: [] };
    const report = await verify(dir, config, [req], "dev");
    expect(calls(dir)).toEqual(["src/a.ts"]);
    expect(report.stages.find((s) => s.stage === "e2e")).toMatchObject({ status: "passed", command: null, output: "runs in a review run only (lastro verify --review): not run while building" });
    expect(report.review).toBeUndefined();
  });

  it("does not run a command on touched files when none of them is kept", async () => {
    const dir = repo();
    const report = await verify(dir, config, [{ code: "REQ-A", type: "behavior", touches: ["README.md"], testFiles: [] }], "dev");
    expect(report.stages.find((s) => s.stage === "lint")).toMatchObject({ status: "passed", command: null, output: "none of the files this stage checks was touched: not run" });
  });

  it("runs each command's review form and the review-only ones in a review run, and says it is one", async () => {
    const dir = repo();
    const report = await verify(dir, config, [{ code: "REQ-A", type: "behavior", touches: ["src/a.ts"], testFiles: [] }], "dev", { review: true });
    expect(calls(dir)).toEqual(["everything", "full-e2e"]);
    expect(report.review).toBe(true);
  });

  it("keeps only the touched files under the command's folder, relative to it", () => {
    const dir = repo();
    mkdirSync(join(dir, "web/src"), { recursive: true });
    writeFileSync(join(dir, "web/src/x.tsx"), "");
    expect(touchedFor(dir, { run: "eslint {touched}", dir: "web" }, ["web/src/x.tsx", "api/y.ts"])).toEqual(["src/x.tsx"]);
    expect(fillCommand("eslint {touched}", { files: [], dirs: [], names: [], touched: ["src/x.tsx"] })).toBe("eslint 'src/x.tsx'");
  });
});

describe("tests named after a requirement run before they are linked (REQ-W0RK4)", () => {
  it("finds the test files that name a requirement's criteria, tracked or new", () => {
    const dir = repo();
    execFileSync("git", ["init", "-q"], { cwd: dir });
    mkdirSync(join(dir, "tests/unit"), { recursive: true });
    writeFileSync(join(dir, "tests/unit/total.test.ts"), 'it("sums the lines (REQ-K7Q2M AC-1)", () => {});\nit("other (REQ-ZZZZZ AC-2)", () => {});\n');
    writeFileSync(join(dir, "tests/unit/other.test.ts"), 'it("nothing about it", () => {});\n');
    writeFileSync(join(dir, "notes.md"), "REQ-K7Q2M AC-1 is not a test file\n");
    const found = discoverTests(dir, { unit: ["tests/unit/**"] }, ["REQ-K7Q2M", "REQ-AAAAA"]);
    expect(Object.fromEntries(found)).toEqual({ "REQ-K7Q2M": ["tests/unit/total.test.ts"] });
  });

  it("finds nothing outside a git repository, and skips a tracked test file that is no longer on disk", () => {
    const levels = { unit: ["tests/unit/**"] };
    expect(discoverTests(repo(), levels, ["REQ-K7Q2M"]).size).toBe(0);
    const dir = repo();
    execFileSync("git", ["init", "-q"], { cwd: dir });
    mkdirSync(join(dir, "tests/unit"), { recursive: true });
    writeFileSync(join(dir, "tests/unit/gone.test.ts"), 'it("sums the lines (REQ-K7Q2M AC-1)", () => {});\n');
    writeFileSync(join(dir, "tests/unit/total.test.ts"), 'it("rounds the total (REQ-K7Q2M AC-2)", () => {});\n');
    execFileSync("git", ["add", "."], { cwd: dir });
    rmSync(join(dir, "tests/unit/gone.test.ts"));
    expect(Object.fromEntries(discoverTests(dir, levels, ["REQ-K7Q2M"]))).toEqual({ "REQ-K7Q2M": ["tests/unit/total.test.ts"] });
  });

  it("adds those files to the command and picks their tests by the requirement's code", () => {
    const selection = selectionFor({ run: "bun test {files} -t '{names}'", level: "unit" }, { unit: ["tests/unit/**"] }, ["tests/unit/a.test.ts::linked"], { files: ["tests/unit/total.test.ts"], patterns: ["\\(REQ-K7Q2M AC-[0-9]+\\)"] });
    expect(fillCommand("bun test {files} -t '{names}'", selection)).toBe("bun test 'tests/unit/a.test.ts' 'tests/unit/total.test.ts' -t 'linked|\\(REQ-K7Q2M AC-[0-9]+\\)'");
  });

  it("runs a requirement with no linked test yet through its named test files", async () => {
    const dir = repo();
    const unit = projectConfigSchema.parse({ project: "p", commands: { unit: { run: "sh run.sh {files} -t '{names}'", level: "unit" } }, types: { behavior: { flow: ["unit"] } }, tests: { levels: { unit: ["tests/**"] } } });
    await verify(dir, unit, [{ code: "REQ-K7Q2M", type: "behavior", touches: [], tests: [], discovered: ["tests/total.test.ts"] }], "dev");
    expect(calls(dir)).toEqual(["tests/total.test.ts -t \\(REQ-K7Q2M AC-[0-9]+\\)"]);
  });
});
