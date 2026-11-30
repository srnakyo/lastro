import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lifecycleService, requirementsService, tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema } from "@lastro/shared";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

/** Runs the test files it is given, records them and whether coverage was asked; the load test takes 45 s. */
const RUNNER = `echo "files=$* coverage=$LASTRO_COVERAGE" >> calls.txt
out='<testsuites>'
for f in "$@"; do
  n=$(basename "$f" .check)
  t=1; [ "$n" = load ] && t=45
  out="$out<testsuite name=\\"$f\\" file=\\"$f\\"><testcase name=\\"$n works\\" time=\\"$t\\"/></testsuite>"
done
echo "$out</testsuites>" > junit.xml
`;

async function setup(lint = false) {
  const ctx = await createProject();
  const commands = { unit: { run: "sh run.sh {files}", report: { junit: "junit.xml" } }, ...(lint ? { suite: { run: "sh run.sh", report: { junit: "junit.xml" } } } : {}) };
  const config = projectConfigSchema.parse({ project: "billing", commands, types: { calculation: { required: [], flow: lint ? ["suite", "unit"] : ["unit"] } } });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const input = discountRequirement(source.code);
  const criteria = [{ code: "AC-1", text: "the rate", tests: ["rate.check::rate works"] }, { code: "AC-2", text: "under load", tests: ["load.check::load works"] }];
  const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, criteria });
  await lifecycleService.start(ctx.project.id, agent, req.code, null);
  await database().requirement.update({ where: { projectId_code: { projectId: ctx.project.id, code: req.code } }, data: { touches: ["rate.ts"] } });
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "agent", kind: "agent" })).token;
  const repo = tempRepo();
  for (const [file, content] of [["run.sh", RUNNER], ["rate.ts", "export const rate = 0.08;\n"], ["rate.check", "rate\n"], ["load.check", "load\n"]] as const) writeFileSync(join(repo, file), content);
  const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
  await run(["init", "billing"]);
  const calls = () => readFileSync(join(repo, "calls.txt"), "utf8").trim().split("\n");
  return { ...ctx, source, code: req.code, repo, run, calls };
}

describe("a fast verify", () => {
  it("runs only the requirement's tests, leaves out a slow one that passed (its pass stands), and does not run again what did not change", async () => {
    const { project, code, repo, run, calls } = await setup();
    const first = await run(["verify", code]);
    expect(first.code).toBe(0);
    expect(calls()).toEqual(["files=load.check rate.check coverage=0"]);
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");

    const again = await run(["verify", code]);
    expect(again.stdout).toContain(`not run again, unchanged since they last passed: ${code}`);
    expect(calls()).toHaveLength(1);

    writeFileSync(join(repo, "rate.ts"), "export const rate = 0.09;\n");
    const changed = await run(["verify", code]);
    expect(changed.stdout).toContain(`✓ ${code}`);
    expect(calls()[1]).toBe("files=rate.check coverage=0");
    expect(changed.stdout).toContain("1 slow test left out, their last pass stands (--slow runs them): load.check::load works 45 s");
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");

    await run(["verify", code, "--slow", "--force", "--coverage"]);
    expect(calls()[2]).toBe("files=load.check rate.check coverage=1");
  });

  it("with no code, verifies what changed since it last ran, and nothing when nothing changed", async () => {
    const { project, actor, source, code, repo, run, calls } = await setup();
    const other = await requirementsService.create(project.id, actor, { ...discountRequirement(source.code), title: "Other rule", criteria: [{ code: "AC-1", text: "the other rule", tests: ["other.check::other works"] }] });
    await lifecycleService.start(project.id, agent, other.code, null);
    await database().requirement.update({ where: { projectId_code: { projectId: project.id, code: other.code } }, data: { touches: ["other.ts"] } });
    writeFileSync(join(repo, "other.ts"), "export const other = 1;\n");
    writeFileSync(join(repo, "other.check"), "other\n");

    const first = await run(["verify"]);
    expect(first.stdout).toContain("= what changed since it last ran: 2 requirements");
    expect(calls()).toEqual(["files=load.check other.check rate.check coverage=0"]);

    const quiet = await run(["verify"]);
    expect(quiet.stdout).toContain("nothing changed since the last verify");
    expect(calls()).toHaveLength(1);

    writeFileSync(join(repo, "other.ts"), "export const other = 2;\n");
    const changed = await run(["verify"]);
    expect(changed.stdout).toContain(`= what changed since it last ran: 1 requirement (${other.code})`);
    expect(calls()[1]).toBe("files=other.check coverage=0");
    expect((await requirementsService.get(project.id, code)).status).toBe("verified");
    expect((await requirementsService.get(project.id, other.code)).status).toBe("verified");
  });

  it("says which test command runs every test of the project on each verify", async () => {
    const { code, run } = await setup(true);
    const res = await run(["verify", code]);
    expect(res.stdout).toContain("! commands.suite runs every test of the project on each verify");
    expect(res.stdout).not.toContain("commands.unit runs every test");
  });
});
