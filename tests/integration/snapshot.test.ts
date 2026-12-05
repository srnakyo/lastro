import { beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { fileURLToPath } from "node:url";
import { exportSnapshot, lifecycleService, overviewService, projectsService, requirementsService, snapshotService } from "@lastro/core";
import { database } from "@lastro/database";
import { readSnapshot } from "@lastro/snapshot";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

const root = fileURLToPath(new URL("../..", import.meta.url));

// These import the whole .lastro/ of this repository, which grows with every requirement: on a busy machine
// one import passes the default 5 s, and the next test's reset then pulls the project from under it.
setDefaultTimeout(30_000);

beforeEach(resetDatabase);

describe("importing this repository's .lastro/", () => {
  it("loads every requirement with its quotes found in the PRD, and recomputes statuses", async () => {
    const snapshot = await readSnapshot(root);
    const { project, actor } = await createProject();
    const report = await snapshotService.import(project.id, actor, snapshot);
    expect(report.plan.requirements.filter((r) => r.change === "new")).toHaveLength(snapshot.requirements.length);
    const views = await requirementsService.list(project.id);
    expect(views.every((v) => v.citations.every((c) => c.found))).toBe(true);
    // What has every criterion tested is approved by Lastro (nothing locks before a delivery).
    expect(views.every((v) => (v.status === "approved" ? v.criteria.every((c) => c.approvedAt && !c.lockedHash) : ["specified", "captured"].includes(v.status)))).toBe(true);
    expect(await database().decision.count({ where: { projectId: project.id } })).toBe(snapshot.decisions.length);
  });

  it("is idempotent: a second import plans nothing and adds no source version", async () => {
    const snapshot = await readSnapshot(root);
    const { project, actor } = await createProject();
    await snapshotService.import(project.id, actor, snapshot);
    const again = await snapshotService.import(project.id, actor, snapshot);
    expect(again.plan.requirements).toEqual([]);
    expect(again.plan.sources).toEqual([]);
    expect(again.plan.human).toEqual([]);
    expect(await database().sourceVersion.count()).toBe(1);
  });

  it("feeds the overview: coverage, pending criteria and quality per module", async () => {
    const { project, actor } = await createProject();
    await snapshotService.import(project.id, actor, await readSnapshot(root));
    const o = await overviewService.project(project.id);
    expect(o.requirements).toBeGreaterThan(20);
    expect(o.pending).toBe(o.requirements);
    expect(o.modules.length).toBeGreaterThan(1);
  });
});

describe("import and the lifecycle actions it brings", () => {
  async function approvedProject() {
    const ctx = await createProject();
    const source = await createBriefSource(ctx.project.id, ctx.actor);
    // Complete, with its tests: Lastro approves it as it is created.
    const req = await requirementsService.create(ctx.project.id, ctx.actor, discountRequirement(source.code));
    return { ...ctx, source, code: req.code };
  }

  it("keeps the date each criterion was first approved through export and import (red first counts from it)", async () => {
    const { project, code } = await approvedProject();
    const first = new Date("2026-01-15T10:00:00.000Z");
    const criteria = { requirement: { projectId: project.id, code } };
    await database().criterion.updateMany({ where: criteria, data: { approvedAt: first } });
    const snapshot = await exportSnapshot(project.id);
    expect(snapshot.requirements[0]?.criteria[0]?.approvedAt).toBe(first.toISOString());

    const later = new Date("2026-11-27T09:00:00.000Z");
    await database().criterion.updateMany({ where: criteria, data: { approvedAt: later } });
    await snapshotService.import(project.id, agent, snapshot);
    expect((await database().criterion.findFirstOrThrow({ where: criteria })).approvedAt).toEqual(first);
  });

  it("re-importing an unchanged export keeps approvals and the work where it is", async () => {
    const { project, code } = await approvedProject();
    await lifecycleService.start(project.id, agent, code, null);
    const report = await snapshotService.import(project.id, agent, await exportSnapshot(project.id));
    expect(report.plan.requirements).toEqual([]);
    const view = await requirementsService.get(project.id, code);
    expect(view.status).toBe("building");
    expect(view.revision).toBe(1);
  });

  it("applies an approval the snapshot brings, from the agent's import as from a person's", async () => {
    const { project, code } = await approvedProject();
    await database().requirement.update({ where: { projectId_code: { projectId: project.id, code } }, data: { status: "specified" } });
    const snapshot = await exportSnapshot(project.id);
    const edited = { ...snapshot, requirements: snapshot.requirements.map((r) => (r.code === code ? { ...r, status: "approved" as const } : r)) };
    const byAgent = await snapshotService.import(project.id, agent, edited);
    expect([byAgent.applied, byAgent.refused]).toEqual([[expect.objectContaining({ kind: "approve", target: code })], []]);
    expect((await requirementsService.get(project.id, code)).status).toBe("approved");
  });

  it("applies the QA configuration an agent's snapshot brings, and names in the audit what it loosens", async () => {
    const { project } = await approvedProject();
    const snapshot = await exportSnapshot(project.id);
    const { behavior: _dropped, ...types } = snapshot.config.types;
    const loosened = { ...snapshot, config: { ...snapshot.config, global_flow: [], types } };
    const report = await snapshotService.import(project.id, agent, loosened);
    expect(report.applied.map((a) => a.kind)).toContain("config");
    const after = await projectsService.getByKey((await database().project.findUniqueOrThrow({ where: { id: project.id } })).workspaceId, "billing");
    expect(Object.keys((after.config as { types: object }).types)).toEqual(["calculation"]);
    const audit = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: "project.config" }, orderBy: { createdAt: "desc" } });
    expect((audit.data as { loosened?: string[] }).loosened).toContain("type behavior removed");
  });

  it("previews without changing anything", async () => {
    const { project, actor, code } = await approvedProject();
    const snapshot = await exportSnapshot(project.id);
    const edited = { ...snapshot, requirements: snapshot.requirements.map((r) => (r.code === code ? { ...r, title: "Renamed" } : r)) };
    const preview = await snapshotService.import(project.id, actor, edited, { dryRun: true });
    expect(preview.plan.requirements).toEqual([{ code, change: "updated", fields: ["title"] }]);
    expect((await requirementsService.get(project.id, code)).title).not.toBe("Renamed");
  });
});
