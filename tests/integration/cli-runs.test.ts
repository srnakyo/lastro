import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { writeFileSync } from "node:fs";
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

/** Like tests sharing a dev database: `a` fails when it runs together with another file, and passes alone. */
const RUNNER = `out='<testsuites>'
for f in "$@"; do
  n=$(basename "$f" .check)
  if [ "$#" -gt 1 ] && [ "$n" = a ]; then c='<failure message="shared data: 328 !== 327"/>'; else c=''; fi
  out="$out<testsuite name=\\"$f\\" file=\\"$f\\"><testcase name=\\"$n works\\">$c</testcase></testsuite>"
done
echo "$out</testsuites>" > junit.xml
`;

async function setup() {
  const ctx = await createProject();
  const config = projectConfigSchema.parse({ project: "billing", commands: { unit: { run: "sh run.sh {files}", report: { junit: "junit.xml" } } }, types: { calculation: { required: [], flow: ["unit"] } } });
  await database().project.update({ where: { id: ctx.project.id }, data: { config } });
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const input = discountRequirement(source.code);
  const codes: string[] = [];
  for (const name of ["a", "b"]) {
    const req = await requirementsService.create(ctx.project.id, ctx.actor, { ...input, title: `Rule ${name}`, criteria: [{ code: "AC-1", text: `${name} works`, tests: [`${name}.check::${name} works`] }] });
    await lifecycleService.start(ctx.project.id, agent, req.code, null);
    codes.push(req.code);
  }
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "agent", kind: "agent" })).token;
  const repo = tempRepo();
  for (const [file, content] of [["run.sh", RUNNER], ["a.check", "a\n"], ["b.check", "b\n"]] as const) writeFileSync(join(repo, file), content);
  const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
  await run(["init", "billing"]);
  return { ...ctx, codes, run };
}

describe("a batch verify whose tests interfere, and the runs from the CLI", () => {
  it("shows the failing test with its message, verifies the failed requirement again alone, and passes", async () => {
    const { project, codes, run } = await setup();
    const res = await run(["verify", ...codes]);
    expect(res.stdout).toContain("✗ a.check::a works");
    expect(res.stdout).toContain("shared data: 328 !== 327");
    expect(res.stdout).toContain(`✓ ${codes[0]} passes alone: its tests interfere with others in the batch`);
    expect(res.code).toBe(0);
    expect((await requirementsService.get(project.id, codes[0] ?? "")).status).toBe("verified");
  });

  it("lists the runs and shows a run's failing tests with their message", async () => {
    const { codes, run } = await setup();
    await run(["verify", ...codes, "--no-retry"]);
    expect((await run(["runs"])).stdout).toContain("1 failed");
    const latest = await run(["run", "latest"]);
    expect(latest.stdout).toContain(`✗ a.check::a works (${codes[0]})`);
    expect(latest.stdout).toContain("shared data: 328 !== 327");
  });
});
