import { beforeEach, describe, expect, it } from "bun:test";
import { agentEventsService, deliveriesService, runningNow, tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { handleApi } from "../../apps/web/src/api-lib";
import { handleRpc } from "../../apps/web/src/api-lib/mcp/rpc";
import { resetDatabase } from "../helpers/db";
import { agent, createProject } from "../helpers/fixtures";

beforeEach(resetDatabase);

const MACHINE = { name: "build-box", cpus: 8, memoryMb: 16384, freeMb: 6144, load: 2.5, slots: 3 };
const session = { agent: "claude-code", externalId: "session-1" };
const minutes = (n: number) => new Date(Date.now() + n * 60_000);

describe("what runs now: projects with agents at work or waiting, and their machines (REQ-RNW0K)", () => {
  it("shows a project while its agent works, with its delivery and machine, then waiting, then gone", async () => {
    const { project, workspace } = await createProject();
    const p = project.id;
    expect(await runningNow(workspace.id)).toEqual({ projects: [], machines: [] });

    await agentEventsService.record(p, session, "session.start", { source: "startup", machine: MACHINE });
    const delivery = await deliveriesService.create(p, agent, { title: "Discount on the annual invoice" });
    let now = await runningNow(workspace.id);
    expect(now.projects).toEqual([expect.objectContaining({ key: "billing", name: "Billing", state: "running", running: 1, waiting: 0, hosts: ["build-box"] })]);
    expect(now.projects[0]?.delivery).toMatchObject({ code: delivery.code, stage: "scope", progress: { percent: 0, step: 1, steps: 8 }, missing: 5 });
    expect(now.machines).toEqual([expect.objectContaining({ name: "build-box", slots: 3, inUse: 1, memoryMb: 16384, freeMb: 6144 })]);

    // The machine goes to its own table, not into the event; a heartbeat moves the session and is not kept.
    const events = await database().agentEvent.findMany({ where: { projectId: p } });
    expect(events.map((e) => [e.kind, e.payload])).toEqual([["session.start", { source: "startup" }]]);
    await agentEventsService.record(p, session, "session.alive", { machine: { ...MACHINE, freeMb: 2048 } });
    expect(await database().agentEvent.count({ where: { projectId: p } })).toBe(1);
    expect((await runningNow(workspace.id)).machines[0]?.freeMb).toBe(2048);

    await agentEventsService.record(p, session, "session.stop", { note: null });
    now = await runningNow(workspace.id);
    expect(now.projects[0]).toMatchObject({ state: "waiting", running: 0, waiting: 1 });
    expect(now.machines[0]?.inUse).toBe(0);
    expect((await runningNow(workspace.id, minutes(11))).projects).toEqual([]);

    await agentEventsService.record(p, session, "session.prompt", {});
    expect((await runningNow(workspace.id, minutes(14))).projects[0]?.state).toBe("running");
    expect((await runningNow(workspace.id, minutes(16))).projects).toEqual([]);

    await agentEventsService.record(p, session, "session.end", { reason: "exit" });
    expect((await runningNow(workspace.id)).projects).toEqual([]);
    expect((await database().agentSession.findFirstOrThrow({ where: { projectId: p } })).endedAt).not.toBeNull();
    expect((await runningNow(workspace.id, minutes(31))).machines).toEqual([]);
  });

  it("takes the machine from the hook's event and the delivery records from the API and MCP", async () => {
    const ctx = await createProject();
    const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "claude", kind: "agent", projectId: ctx.project.id })).token;
    const call = (method: string, path: string, body?: unknown) =>
      handleApi(new Request(`http://lastro.test/api/v1${path}`, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }));

    expect((await call("POST", "/projects/billing/agent-events", { agent: "claude-code", session: "s-9", kind: "session.prompt", payload: { machine: MACHINE } })).status).toBe(200);
    expect((await runningNow(ctx.workspace.id)).projects[0]?.hosts).toEqual(["build-box"]);

    const { code } = (await (await call("POST", "/projects/billing/deliveries", { title: "Discount" })).json()) as { code: string };
    const critique = await call("POST", `/projects/billing/deliveries/${code}/critique`, { critic: "scope-critic", verdict: "changes", note: "the size is missing" });
    expect(((await critique.json()) as { critiques: unknown[] }).critiques).toEqual([expect.objectContaining({ stage: "scope", critic: "scope-critic", verdict: "changes" })]);
    expect((await call("POST", `/projects/billing/deliveries/${code}/pull-request`, { url: "https://git.example.com/pull/3", head: "abc1234" })).status).toBe(200);
    expect((await call("POST", `/projects/billing/deliveries/${code}/production`, { action: "start" })).status).toBe(409);

    const rpc = async (name: string, args: Record<string, unknown>) =>
      (await handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, await tokensService.verify(token), null, "s-9")) as { result: { isError?: boolean; content: { text: string }[] } };
    const ok = await rpc("lastro_delivery_critique", { delivery: code, critic: "scope-critic", verdict: "ok" });
    expect(ok.result.isError).toBeFalsy();
    expect(JSON.parse(ok.result.content[0]?.text ?? "{}")).toMatchObject({ critiques: [{ critic: "scope-critic", verdict: "ok", returned: true }] });
    const pr = await rpc("lastro_delivery_pull_request", { delivery: code, url: "https://git.example.com/pull/3", head: "def5678", ci: "pending" });
    expect(JSON.parse(pr.result.content[0]?.text ?? "{}")).toMatchObject({ merge: { pullRequest: { head: "def5678", ci: "pending", mergeable: "unknown" } } });
    const prod = await rpc("lastro_delivery_production", { delivery: code, action: "end" });
    expect(prod.result.isError).toBe(true);
  });
});
