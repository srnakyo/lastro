import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { criteriaService, exportSnapshot, requirementsService, snapshotService, tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

const NOTE = "staging: 30M messages in 10 minutes, commit p95 under 50 ms";

async function approved() {
  const ctx = await createProject();
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const req = await requirementsService.create(ctx.project.id, ctx.actor, discountRequirement(source.code));
  return { ...ctx, code: req.code };
}

const criterion = (projectId: string, code: string) => database().criterion.findFirstOrThrow({ where: { code: "AC-1", requirement: { projectId, code } } });

describe("a check outside dev, noted on a criterion (REQ-T3D5V)", () => {
  it("is the dev's: it blocks nothing, keeps the lock and the status, and is in the audit", async () => {
    const { project, code } = await approved();
    const before = await criterion(project.id, code);
    await criteriaService.noteElsewhere(project.id, agent, code, "AC-1", NOTE);
    const after = await criterion(project.id, code);
    expect([after.elsewhere, after.lockedHash, after.lockedAt]).toEqual([NOTE, before.lockedHash, before.lockedAt]);
    expect((await requirementsService.get(project.id, code)).status).toBe("approved");
    expect(await database().auditEvent.count({ where: { projectId: project.id, action: "criterion.elsewhere", actorType: "agent" } })).toBe(1);
    await criteriaService.noteElsewhere(project.id, agent, code, "AC-1", null);
    expect((await criterion(project.id, code)).elsewhere).toBeNull();
  });

  it("goes through export and import, and a changed note reopens nothing", async () => {
    const { project, code } = await approved();
    await criteriaService.noteElsewhere(project.id, agent, code, "AC-1", NOTE);
    const snapshot = await exportSnapshot(project.id);
    expect(snapshot.requirements[0]?.criteria[0]?.elsewhere).toBe(NOTE);
    const edited = { ...snapshot, requirements: snapshot.requirements.map((r) => ({ ...r, criteria: r.criteria.map((c) => ({ ...c, elsewhere: "production: one day of real traffic" })) })) };
    const report = await snapshotService.import(project.id, agent, edited);
    expect(report.plan.requirements).toEqual([]);
    expect((await criterion(project.id, code)).elsewhere).toBe("production: one day of real traffic");
    expect((await requirementsService.get(project.id, code)).status).toBe("approved");
  });

  it("is noted from the CLI, and `lastro req work` suggests the tests still missing", async () => {
    const { project, workspace, actor, code } = await approved();
    const input = discountRequirement((await database().source.findFirstOrThrow({ where: { projectId: project.id } })).code);
    const untested = await requirementsService.create(project.id, actor, { ...input, title: "Untested", criteria: input.criteria.map((c) => ({ ...c, tests: [] })) });
    const token = (await tokensService.create(workspace.id, actor, { name: "agent", kind: "agent" })).token;
    const repo = tempRepo();
    const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
    await run(["init", "billing"]);
    expect((await run(["req", "elsewhere", code, "AC-1", NOTE])).stdout).toContain("noted for the dev, outside dev");
    expect((await criterion(project.id, code)).elsewhere).toBe(NOTE);
    const work = await run(["req", "work", untested.code]);
    expect(work.code).toBe(0);
    expect(work.stdout).toContain(`AC-1: a unit test`);
    expect(work.stdout).toContain(`(${untested.code} AC-1)`);
  });
});
