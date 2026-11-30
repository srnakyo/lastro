import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verify } from "@lastro/runner";
import { projectConfigSchema, TEST_QUALITY_STAGE } from "@lastro/shared";

const config = projectConfigSchema.parse({
  project: "shop",
  tests: { coverage_report: "coverage/lcov.info", strict: true },
  commands: { unit: { run: "sh unit.sh", report: { junit: "junit.xml" } } },
  types: { behavior: { flow: ["unit"], tests: { levels: [], coverage: { functions: 100 } } } },
});

const requirement = { code: "REQ-K7Q2M", type: "behavior", touches: ["src/shared.ts"], status: "building", testFiles: [], tests: [] };

/** The project's unit command: one passing test, and an LCOV report where only the given function ran. */
function unitRunning(repo: string, ran: "a" | "b") {
  const lcov = ["TN:", "SF:src/shared.ts", "FN:1,a", "FN:2,b", `FNDA:${ran === "a" ? 1 : 0},a`, `FNDA:${ran === "b" ? 1 : 0},b`, "FNF:2", `FNH:1`, "end_of_record"].join("\n");
  writeFileSync(join(repo, "unit.sh"), `mkdir -p coverage\ncat > coverage/lcov.info <<'X'\n${lcov}\nX\ncat > junit.xml <<'X'\n<testsuites><testsuite name="t" file="t.test.ts"><testcase name="runs"/></testsuite></testsuites>\nX\n`);
}

const quality = async (repo: string) => (await verify(repo, config, [requirement], "agent")).stages.find((s) => s.stage === TEST_QUALITY_STAGE);

describe("a verify that runs only its requirement's tests (REQ-C0V3R)", () => {
  it("keeps a shared file covered by what an earlier run measured, and measures it again once it changes", async () => {
    const repo = mkdtempSync(join(tmpdir(), "lastro-covmem-"));
    mkdirSync(join(repo, "src"));
    writeFileSync(join(repo, "src/shared.ts"), "export function a() {}\nexport function b() {}\n");
    // Another requirement's tests ran b; this one's run only a.
    unitRunning(repo, "b");
    expect((await quality(repo))?.status).toBe("failed");
    unitRunning(repo, "a");
    expect((await quality(repo))?.status).toBe("passed");
    writeFileSync(join(repo, "src/shared.ts"), "export function a() { return 1 }\nexport function b() {}\n");
    const again = await quality(repo);
    expect(again?.status).toBe("failed");
    expect(again?.output).toContain("not run: b");
  });
});

describe("test quality that is only suggested (tests.strict off)", () => {
  it("passes the stage and lists what is missing as suggestions", async () => {
    const repo = mkdtempSync(join(tmpdir(), "lastro-suggest-"));
    mkdirSync(join(repo, "src"));
    writeFileSync(join(repo, "src/shared.ts"), "export function a() {}\nexport function b() {}\n");
    unitRunning(repo, "a");
    const lax = projectConfigSchema.parse({ ...config, tests: { ...config.tests, strict: false } });
    const stage = (await verify(repo, lax, [requirement], "agent")).stages.find((s) => s.stage === TEST_QUALITY_STAGE);
    expect(stage?.status).toBe("passed");
    expect(stage?.findings.map((f) => f.level)).toEqual(["warning"]);
    expect(stage?.output).toContain("suggestion: src/shared.ts: 50% of the functions run in tests");
  });
});
