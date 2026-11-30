import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { agentContext, exportSnapshot, snapshotService, systemDiagramsService, tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { handleApi } from "../../apps/web/src/api-lib";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { agent, createProject } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

const ARCHITECTURE = "flowchart LR\n  api[API] --> ledger[(Ledger)]\n";

describe("diagrams of the system the agent draws (REQ-D1AGR)", () => {
  it("are created and replaced by slug, listed in order, removed, and each change is in the audit", async () => {
    const { project } = await createProject();
    await systemDiagramsService.put(project.id, agent, { slug: "architecture", title: "Architecture", source: ARCHITECTURE });
    await systemDiagramsService.put(project.id, agent, { slug: "send-flow", title: "Sending a message", about: "From the API to the webhook", source: "sequenceDiagram\n  A->>B: send\n" });
    await systemDiagramsService.put(project.id, agent, { slug: "architecture", title: "Architecture, with the ledger", source: ARCHITECTURE });
    expect((await systemDiagramsService.list(project.id)).map((d) => [d.slug, d.title])).toEqual([["architecture", "Architecture, with the ledger"], ["send-flow", "Sending a message"]]);
    await systemDiagramsService.remove(project.id, agent, "send-flow");
    expect((await systemDiagramsService.list(project.id)).map((d) => d.slug)).toEqual(["architecture"]);
    expect(await database().auditEvent.count({ where: { projectId: project.id, action: { in: ["diagram.put", "diagram.remove"] }, actorType: "agent" } })).toBe(4);
    await expect(systemDiagramsService.put(project.id, agent, { slug: "Not A Slug", title: "x", source: "x" })).rejects.toThrow("lowercase letters");
  });

  it("go through export and import, and are in the agent's context", async () => {
    const { project } = await createProject();
    await systemDiagramsService.put(project.id, agent, { slug: "architecture", title: "Architecture", source: ARCHITECTURE });
    const snapshot = await exportSnapshot(project.id);
    expect(snapshot.diagrams).toEqual([{ slug: "architecture", title: "Architecture", about: null, source: ARCHITECTURE.trim() }]);
    const edited = { ...snapshot, diagrams: [{ slug: "architecture", title: "Architecture v2", about: null, source: ARCHITECTURE }] };
    const report = await snapshotService.import(project.id, agent, edited);
    expect(report.plan.diagrams).toEqual(["architecture"]);
    expect((await systemDiagramsService.list(project.id))[0]?.title).toBe("Architecture v2");
    expect((await snapshotService.import(project.id, agent, edited)).plan.diagrams).toEqual([]);
    expect((await agentContext(project.id)).diagrams.map((d) => d.slug)).toEqual(["architecture"]);
  });

  it("are drawn from the CLI, from a file, written to .lastro/diagrams by lastro export, and removed", async () => {
    const { project, workspace, actor } = await createProject();
    const token = (await tokensService.create(workspace.id, actor, { name: "agent", kind: "agent" })).token;
    const repo = tempRepo();
    const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
    await run(["init", "billing"]);
    writeFileSync(join(repo, "architecture.mmd"), ARCHITECTURE);
    const put = await run(["diagram", "put", "architecture", "--title", "Architecture", "--file", "architecture.mmd"]);
    expect(put.code).toBe(0);
    expect((await run(["diagram", "list"])).stdout).toContain("architecture");
    await run(["export"]);
    expect(readFileSync(join(repo, ".lastro", "diagrams", "architecture.yml"), "utf8")).toContain("api[API] --> ledger[(Ledger)]");
    expect((await systemDiagramsService.list(project.id)).length).toBe(1);
    expect((await run(["diagram", "rm", "architecture"])).stdout).toContain("diagram architecture removed");
    expect(await systemDiagramsService.list(project.id)).toEqual([]);
    expect((await run(["diagram", "rm", "architecture"])).code).not.toBe(0);
  });

  it("refuses a Mermaid source that does not parse, with the line, through the API", async () => {
    const { workspace, actor } = await createProject();
    const token = (await tokensService.create(workspace.id, actor, { name: "agent", kind: "agent" })).token;
    const put = (source: string) => handleApi(new Request("http://lastro.test/api/v1/projects/billing/diagrams/front", { method: "PUT", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ title: "Front", source }) }));
    const bad = await put("flowchart TD\n  A[o sem permissão<br/>(Disparar, Aprovar)] --> B");
    expect(bad.status).toBe(422);
    expect(((await bad.json()) as { error: string }).error).toContain("the Mermaid source does not parse: Parse error on line 2");
    expect((await put("flowchart TD\n  A[\"o sem permissão (Disparar, Aprovar)\"] --> B")).status).toBe(200);
  });
});
