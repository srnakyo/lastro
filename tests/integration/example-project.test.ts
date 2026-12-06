import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { validateExport } from "@lastro/snapshot";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { createProject } from "../helpers/fixtures";
import { run } from "../helpers/process";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

const example = fileURLToPath(new URL("../../examples/coupon", import.meta.url));

/** The example as someone clones it: its files in a git repository of its own, nothing it generated. */
async function cloned() {
  const repo = tempRepo();
  cpSync(example, repo, { recursive: true });
  for (const generated of [".lastro/.out", "coverage"]) rmSync(join(repo, generated), { recursive: true, force: true });
  for (const args of [["init", "-q"], ["add", "."], ["-c", "user.email=a@example.test", "-c", "user.name=A", "commit", "-qm", "example"]]) await run("git", args, { cwd: repo, env: { PATH: process.env.PATH ?? "" } });
  return repo;
}

describe("the example project (REQ-XMP1E)", () => {
  it("is a valid .lastro/ export", () => {
    expect(validateExport(example)).toEqual([]);
  });

  it("goes from a clone to a green gate: init creates its project from its .lastro/, verify proves both requirements", async () => {
    const { workspace, actor } = await createProject();
    const token = (await tokensService.create(workspace.id, actor, { name: "cli", kind: "agent" })).token;
    const repo = await cloned();
    const cli = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });

    const init = await cli(["init", "--json"]);
    expect(init.code).toBe(0);
    expect(JSON.parse(init.stdout)).toMatchObject({ project: "coupon-example", created: true, imported: true });
    const project = await database().project.findFirstOrThrow({ where: { workspaceId: workspace.id, key: "coupon-example" } });
    expect(await database().requirement.count({ where: { projectId: project.id } })).toBe(2);

    const verify = await cli(["verify", "REQ-CPN01", "REQ-CPN02", "--json"]);
    expect(verify.code).toBe(0);
    expect(JSON.parse(verify.stdout)).toMatchObject({ pass: true, red: [] });
    // Each requirement runs only its own tests, and its stage keeps their results: nothing warns, and one run
    // proves both, with no second run of one of them alone.
    expect(verify.stderr).not.toContain("runs every test of the project");
    expect(await database().run.count({ where: { projectId: project.id } })).toBe(1);
    const refsOf = async (code: string) => (await database().testResult.findMany({ where: { runStage: { requirement: { projectId: project.id, code } } }, select: { test: { select: { ref: true } } } })).map((r) => r.test.ref).sort();
    expect(await refsOf("REQ-CPN01")).toEqual(["tests/coupon.test.ts::refuses a second coupon"]);
    expect(await refsOf("REQ-CPN02")).toEqual(["tests/coupon.test.ts::floors the total at shipping", "tests/coupon.test.ts::takes the coupon off the subtotal"]);
    expect((await cli(["init"])).stdout).toContain("already initialized");

    // Its README: break the rule and verify again, and the requirement it breaks goes red.
    const code = join(repo, "src", "coupon.ts");
    writeFileSync(code, readFileSync(code, "utf8").replace("Math.max(order.subtotal - discount, 0)", "(order.subtotal - discount)"));
    const broken = await cli(["verify", "--json", "--no-retry"]);
    expect(broken.code).toBe(1);
    expect(JSON.parse(broken.stdout)).toMatchObject({ pass: false, red: ["REQ-CPN02"] });
  }, 120_000);
});
