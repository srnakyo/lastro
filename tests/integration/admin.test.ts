import { beforeEach, describe, expect, it } from "bun:test";
import { membersService, projectsService, requirementsService } from "@lastro/core";
import { database } from "@lastro/database";
import { projectConfigSchema } from "@lastro/shared";
import { resetDatabase } from "../helpers/db";
import { agent, createBriefSource, createProject, createUser, discountRequirement, person } from "../helpers/fixtures";

beforeEach(resetDatabase);

describe("QA configuration", () => {
  it("takes a stricter configuration from the agent and re-checks requirements against new required fields; a loosening is named in the audit", async () => {
    const { project, actor } = await createProject();
    const source = await createBriefSource(project.id, actor);
    const input = discountRequirement(source.code);
    // Without tests yet, so it waits in specified for them.
    const req = await requirementsService.create(project.id, actor, { ...input, criteria: input.criteria.map((c) => ({ ...c, tests: [] })) });
    expect(req.status).toBe("specified");
    const current = projectConfigSchema.parse(project.config);
    const stricter = { ...current, types: { ...current.types, calculation: { required: ["data_source", "examples", "period"], flow: [], tests: { levels: [] } } } };
    await projectsService.updateConfig(project.id, agent, stricter);
    expect((await requirementsService.get(project.id, req.code)).status).toBe("captured");
    const dropped = { ...stricter, types: { calculation: stricter.types.calculation } };
    await projectsService.updateConfig(project.id, agent, dropped);
    const audit = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: "project.config" }, orderBy: { createdAt: "desc" } });
    expect((audit.data as { loosened?: string[] }).loosened).toEqual(["type behavior removed"]);
  });
});

describe("members", () => {
  it("lets an owner add, promote and remove members, and keeps one owner", async () => {
    const { workspace, actor } = await createProject();
    const other = await createUser("user-2");
    await membersService.add(workspace.id, actor, other.email, "member");
    const list = await membersService.list(workspace.id);
    expect(list.map((m) => m.role)).toEqual(["owner", "member"]);
    const [owner, newcomer] = list;
    if (!owner || !newcomer) throw new Error("expected two members");
    await expect(membersService.add(workspace.id, person(other.id), "nobody@example.test", "member")).rejects.toThrow("only owners and admins");
    await membersService.setRole(workspace.id, actor, newcomer.id, "admin");
    await expect(membersService.setRole(workspace.id, actor, owner.id, "member")).rejects.toThrow("at least one owner");
    await membersService.remove(workspace.id, actor, newcomer.id);
    expect(await membersService.list(workspace.id)).toHaveLength(1);
  });
});
