import { beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, repairEscapedTestRefs, requirementsService, runsService } from "@lastro/core";
import { database } from "@lastro/database";
import { parseJunit } from "@lastro/runner";
import { criterionHash, plainTestRef, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const PLAIN = "tests/site.test.ts::CSP (REQ-AAAA1 AC-1) > default-src 'none' and no <meta> \"unsafe\" & co";
const ESCAPED = "tests/site.test.ts::CSP (REQ-AAAA1 AC-1) > default-src &apos;none&apos; and no &lt;meta&gt; &quot;unsafe&quot; &amp; co";

/** Vitest escapes a test name twice: once itself, once as XML. */
const VITEST = `<testsuites><testsuite name="tests/site.test.ts"><testcase classname="tests/site.test.ts" name="CSP (REQ-AAAA1 AC-1) &gt; default-src &amp;apos;none&amp;apos; and no &amp;lt;meta&amp;gt; &amp;quot;unsafe&amp;quot; &amp;amp; co" time="0.1"/></testsuite></testsuites>`;

describe("a test name a reporter escaped twice", () => {
  it("is read, linked and repaired as the name written in the test file", async () => {
    expect(plainTestRef(ESCAPED)).toBe(PLAIN);
    expect(plainTestRef("a.test.ts::x &#39;y&#x27; z")).toBe("a.test.ts::x 'y' z");
    expect(parseJunit(VITEST)[0]?.ref).toBe(PLAIN);

    const { project, actor } = await createProject();
    const source = await createBriefSource(project.id, actor);
    const req = await requirementsService.create(project.id, actor, { ...discountRequirement(source.code), criteria: [{ code: "AC-1", text: "the CSP", tests: [ESCAPED] }] });
    const criterion = () => database().criterion.findFirstOrThrow({ where: { requirement: { code: req.code } }, include: { tests: true } });
    expect((await criterion()).tests.map((t) => t.testRef)).toEqual([PLAIN]);

    // Stored before Lastro undid the escape: a link and a test under the escaped name, and the same test plain.
    const c = await criterion();
    await database().criterionTest.create({ data: { criterionId: c.id, testRef: "tests/site.test.ts::other &apos;x&apos;" } });
    await database().criterion.update({ where: { id: c.id }, data: { lockedHash: await criterionHash(c.text, [PLAIN, "tests/site.test.ts::other &apos;x&apos;"]) } });
    const report = (ref: string): RunReportInput => ({
      trigger: "agent", commit: "abc1234", branch: null, dirty: false, environment: {}, startedAt: new Date().toISOString(), durationMs: 1, trees: {},
      stages: [{ requirement: null, stage: "unit", condition: null, command: "vitest", exitCode: 0, status: "passed", durationMs: 1, output: "", findings: [], results: [{ ref, file: "tests/site.test.ts", name: ref.split("::")[1] ?? "", status: "passed", durationMs: 1, message: null }] }],
    });
    // A report from an older CLI still lands under the plain name.
    await runsService.record(project.id, agent, report(ESCAPED));
    await runsService.record(project.id, agent, report(PLAIN));
    expect(await database().test.count({ where: { projectId: project.id } })).toBe(1);
    const old = await database().test.create({ data: { projectId: project.id, ref: ESCAPED, file: "tests/site.test.ts", name: "escaped" } });
    const stage = await database().runStage.findFirstOrThrow({ where: { run: { projectId: project.id } } });
    await database().testResult.create({ data: { testId: old.id, runStageId: stage.id, status: "passed", durationMs: 1 } });
    await database().test.create({ data: { projectId: project.id, ref: "tests/site.test.ts::other &apos;x&apos;", file: "tests/site.test.ts", name: "other &apos;x&apos;" } });

    expect(await repairEscapedTestRefs()).toEqual({ renamed: 1, merged: 1, links: 1 });
    const tests = await database().test.findMany({ where: { projectId: project.id }, orderBy: { ref: "asc" }, include: { _count: { select: { results: true } } } });
    expect(tests.map((t) => [t.ref, t._count.results])).toEqual([[PLAIN, 3], ["tests/site.test.ts::other 'x'", 0]]);
    const repaired = await criterion();
    expect(repaired.tests.map((t) => t.testRef).sort()).toEqual([PLAIN, "tests/site.test.ts::other 'x'"]);
    expect(repaired.lockedHash).toBe(await criterionHash(repaired.text, [PLAIN, "tests/site.test.ts::other 'x'"]));

    await criteriaService.unlinkTest(project.id, actor, req.code, "AC-1", "tests/site.test.ts::other &apos;x&apos;");
    expect((await criterion()).tests.map((t) => t.testRef)).toEqual([PLAIN]);
    expect(await repairEscapedTestRefs()).toEqual({ renamed: 0, merged: 0, links: 0 });
  });
});
