import { beforeEach, describe, expect, it } from "bun:test";
import { lifecycleService, overviewService, projectsPage, projectsService, requirementsService, runsService, workspaceSummaries } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema, type Actor, type RunReportInput } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

const GREEN = "tests/discount.test.ts::shows the 8% line for 60 seats";
const RED = "tests/discount.test.ts::rounds the old way";

const result = (ref: string, status: "passed" | "failed") => {
  const [file = "", name = ""] = ref.split("::");
  return { ref, file, name, status, durationMs: 1, message: null };
};

const run = (code: string, results: ReturnType<typeof result>[], startedAt: Date): RunReportInput => ({
  trigger: "agent", commit: "abc1234", branch: "feat/discount", dirty: false, environment: {}, startedAt: startedAt.toISOString(), durationMs: 10,
  trees: { [code]: "sha256:a" },
  stages: [{ requirement: code, stage: "unit", condition: null, command: "bun test", exitCode: 0, status: "passed", durationMs: 5, output: "", results, findings: [] }],
});

async function addProject(workspaceId: string, actor: Actor, key: string, name: string, description?: string) {
  return projectsService.create(workspaceId, actor, { key, name, ...(description ? { description } : {}), config: projectConfigSchema.parse({ project: key, approval: { spec: ["dev"] }, types: { calculation: { required: ["data_source", "examples"] } } }) });
}

/** A requirement with two tests linked, built, and verified by a run with the given results, started at the given time. */
async function verified(projectId: string, actor: Actor, results: ReturnType<typeof result>[], at: Date) {
  const source = await createBriefSource(projectId, actor);
  const input = discountRequirement(source.code);
  const req = await requirementsService.create(projectId, actor, { ...input, criteria: [{ code: "AC-1", text: input.criteria[0]?.text ?? "", tests: [GREEN, RED] }] });
  await lifecycleService.start(projectId, agent, req.code, "feat/discount");
  await runsService.record(projectId, agent, run(req.code, results, at));
  return req;
}

describe("the projects page (REQ-PR0J5)", () => {
  it("sums each project of the workspace as its own overview does, and leaves archived ones out (REQ-PR0J5 AC-1)", async () => {
    const { workspace, project, actor } = await createProject();
    await verified(project.id, actor, [result(GREEN, "passed"), result(RED, "failed")], new Date());
    const empty = await addProject(workspace.id, actor, "empty", "Empty one");
    const archived = await addProject(workspace.id, actor, "old", "Old one");
    await database().project.update({ where: { id: archived.id }, data: { archivedAt: new Date() } });

    const summaries = await workspaceSummaries(workspace.id);
    expect(summaries.map((s) => s.key)).toEqual(["billing", "empty"]);
    const billing = summaries.find((s) => s.key === "billing");
    const overview = await overviewService.project(project.id);
    expect(billing).toMatchObject({ requirements: overview.requirements, pending: overview.pending, coverage: overview.coverage, tests: overview.tests, gate: "failing" });
    expect(billing?.lastRun?.startedAt).toEqual(overview.runs[0]?.startedAt);
    expect(summaries.find((s) => s.id === empty.id)).toMatchObject({ requirements: 0, pending: 0, coverage: 0, tests: { tests: 0, failed: 0, pending: 0 }, lastRun: null, gate: "no_runs" });
  });

  it("searches name, key and description without accents, counts each gate over the search, sorts and pages (REQ-PR0J5 AC-2)", async () => {
    const { workspace, project, actor } = await createProject();
    await verified(project.id, actor, [result(GREEN, "passed"), result(RED, "failed")], new Date(Date.now() - 60_000));
    const green = await addProject(workspace.id, actor, "logistics", "Logística", "Routes and fleet");
    await verified(green.id, actor, [result(GREEN, "passed"), result(RED, "passed")], new Date());
    await addProject(workspace.id, actor, "portal", "Customer portal", "Where the fleet owners sign in");

    const all = await projectsPage(workspace.id, {});
    expect(all.counts).toEqual({ all: 3, failing: 1, passing: 1, no_runs: 1 });
    expect(all.items.map((p) => p.key)).toEqual(["billing", "portal", "logistics"]);

    const fleet = await projectsPage(workspace.id, { q: "FLEET" });
    expect(fleet.counts).toEqual({ all: 2, failing: 0, passing: 1, no_runs: 1 });
    expect((await projectsPage(workspace.id, { q: "logistica" })).items.map((p) => p.key)).toEqual(["logistics"]);
    expect((await projectsPage(workspace.id, { filter: "failing" })).items.map((p) => p.key)).toEqual(["billing"]);
    expect((await projectsPage(workspace.id, { sort: "activity" })).items.map((p) => p.key)).toEqual(["logistics", "billing", "portal"]);

    const second = await projectsPage(workspace.id, { size: 2, page: 2 });
    expect(second).toMatchObject({ total: 3, page: 2, pages: 2, size: 2 });
    expect(second.items.map((p) => p.key)).toEqual(["logistics"]);
    // A page past the end shows the last one.
    expect((await projectsPage(workspace.id, { size: 2, page: 9 })).page).toBe(2);
  });

  it("reads another workspace's projects only from that workspace (REQ-PR0J5 AC-1)", async () => {
    const { project, actor } = await createProject();
    const other = await database().workspace.create({ data: { name: "Other", slug: "other" } });
    await addProject(other.id, actor, "theirs", "Theirs");
    expect((await projectsPage(other.id, {})).items.map((p) => p.key)).toEqual(["theirs"]);
    expect((await workspaceSummaries(project.workspaceId)).map((p) => p.key)).toEqual(["billing"]);
  });
});
