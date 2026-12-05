import { beforeEach, describe, expect, it } from "bun:test";
import { deliveriesService, tokensService } from "@lastro/core";
import { GUIDANCE, LASTRO_VERSION, WORKFLOW_NAMES } from "@lastro/shared";
import { outputOf, type ToolName } from "../../apps/web/src/api-lib/mcp/catalog";
import { handleMcpHttp } from "../../apps/web/src/api-lib/mcp/http";
import { handleRpc } from "../../apps/web/src/api-lib/mcp/rpc";
import { resetDatabase } from "../helpers/db";
import { createBriefSource, createProject, discountRequirement } from "../helpers/fixtures";

beforeEach(resetDatabase);

type Answer = { result?: Record<string, unknown> & { content?: { text: string }[] }; error?: { code: number; message: string; data?: unknown } };

async function setup() {
  const ctx = await createProject();
  const source = await createBriefSource(ctx.project.id, ctx.actor);
  const { token } = await tokensService.create(ctx.workspace.id, ctx.actor, { name: "agent", kind: "agent", projectId: ctx.project.id });
  const verified = await tokensService.verify(token);
  const rpc = async (method: string, params?: Record<string, unknown>) => (await handleRpc({ jsonrpc: "2.0", id: 1, method, params }, verified, null, "s-1")) as Answer;
  const modern = (method: string, params: Record<string, unknown> = {}, version = "2026-07-28") => rpc(method, { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} } });
  return { ...ctx, source, token, rpc, modern };
}

describe("the MCP protocol, old and new (REQ-MCP7S)", () => {
  it("answers initialize in the client's version when it speaks it, with its instructions and Lastro's version", async () => {
    const { rpc } = await setup();
    const asked = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(asked.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "lastro", version: LASTRO_VERSION }, instructions: GUIDANCE });
    expect(Object.keys(asked.result?.capabilities as object).sort()).toEqual(["prompts", "resources", "tools"]);
    expect((await rpc("initialize", { protocolVersion: "1999-01-01" })).result?.protocolVersion).toBe("2025-11-25");
  });

  it("speaks 2026-07-28 with no handshake: discover, complete results with how long to keep them, and a clear refusal of a version it does not know", async () => {
    const { modern } = await setup();
    const discover = await modern("server/discover");
    expect(discover.result).toMatchObject({ resultType: "complete", cacheScope: "public", instructions: GUIDANCE, _meta: { "io.modelcontextprotocol/serverInfo": { name: "lastro", version: LASTRO_VERSION } } });
    expect(discover.result?.supportedVersions).toEqual(expect.arrayContaining(["2026-07-28", "2025-11-25", "2025-06-18"]));
    const tools = await modern("tools/list");
    expect(tools.result).toMatchObject({ resultType: "complete", ttlMs: expect.any(Number), cacheScope: "public" });
    const unknown = await modern("tools/list", {}, "2099-01-01");
    expect(unknown.error).toMatchObject({ code: -32022, data: { requested: "2099-01-01", supported: expect.arrayContaining(["2026-07-28"]) } });
  });

  it("refuses over HTTP a version it does not speak and a header that disagrees with the request, with 400", async () => {
    const { token } = await setup();
    const post = (body: unknown, version?: string) =>
      handleMcpHttp(new Request("http://lastro.test/api/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(version ? { "mcp-protocol-version": version } : {}) }, body: JSON.stringify(body) }));
    const meta = (version: string) => ({ _meta: { "io.modelcontextprotocol/protocolVersion": version, "io.modelcontextprotocol/clientCapabilities": {} } });
    expect((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "2025-06-18")).status).toBe(200);
    expect((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" })).status).toBe(200);
    expect((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "2099-01-01")).status).toBe(400);
    const mismatch = await post({ jsonrpc: "2.0", id: 2, method: "tools/list", params: meta("2026-07-28") }, "2025-11-25");
    expect(mismatch.status).toBe(400);
    expect(((await mismatch.json()) as Answer).error?.code).toBe(-32020);
    expect((await post({ jsonrpc: "2.0", id: 3, method: "tools/list", params: meta("2026-07-28") }, "2026-07-28")).status).toBe(200);
  });
});

describe("what the MCP server offers an agent (REQ-MCP7S)", () => {
  it("names each tool and says whether it only reads, so a client can allow the readers without asking", async () => {
    const { rpc } = await setup();
    const tools = (await rpc("tools/list")).result?.tools as { name: string; title: string; annotations: Record<string, unknown> }[];
    const readers = tools.filter((t) => t.annotations.readOnlyHint === true).map((t) => t.name);
    for (const tool of tools) {
      expect(typeof tool.title).toBe("string");
      expect(Object.keys(tool.annotations).sort()).toEqual(["destructiveHint", "idempotentHint", "openWorldHint", "readOnlyHint", "title"]);
      expect(tool.annotations.openWorldHint).toBe(false);
    }
    expect(readers).toEqual(expect.arrayContaining(["lastro_context", "lastro_list", "lastro_get_requirement", "lastro_gate_status", "lastro_deliveries", "lastro_delivery"]));
    for (const writer of ["lastro_propose_requirements", "lastro_update_requirement", "lastro_unlock", "lastro_delivery_next"]) expect(readers).not.toContain(writer);
    expect(tools.find((t) => t.name === "lastro_update_requirement")?.annotations.destructiveHint).toBe(true);
    expect(tools.find((t) => t.name === "lastro_propose_requirements")?.annotations.destructiveHint).toBe(false);
  });

  it("answers as data too, matching the shape a tool promises", async () => {
    const { rpc, source } = await setup();
    await rpc("tools/call", { name: "lastro_propose_requirements", arguments: { requirements: [discountRequirement(source.code)] } });
    for (const name of ["lastro_list", "lastro_gate_status"] as ToolName[]) {
      const answer = await rpc("tools/call", { name, arguments: {} });
      const schema = outputOf(name);
      expect(schema).not.toBeNull();
      expect(() => schema?.parse(answer.result?.structuredContent)).not.toThrow();
    }
    const listed = await rpc("tools/call", { name: "lastro_list", arguments: {} });
    expect((listed.result?.structuredContent as { items: unknown[] }).items).toEqual(JSON.parse(listed.result?.content?.[0]?.text ?? "[]"));
    const failed = await rpc("tools/call", { name: "lastro_get_requirement", arguments: { code: "REQ-ZZZZZ" } });
    expect(failed.result?.isError).toBe(true);
  });

  it("lets the agent read the context, each requirement and each delivery as resources", async () => {
    const { rpc, modern, source } = await setup();
    await rpc("tools/call", { name: "lastro_propose_requirements", arguments: { requirements: [discountRequirement(source.code)] } });
    const [code] = ((await rpc("tools/call", { name: "lastro_list", arguments: {} })).result?.structuredContent as { items: { code: string }[] }).items.map((r) => r.code);
    const listed = (await rpc("resources/list")).result?.resources as { uri: string }[];
    expect(listed.map((r) => r.uri)).toEqual(expect.arrayContaining(["lastro://context", "lastro://requirements", "lastro://deliveries", "lastro://glossary", `lastro://requirements/${code}`]));
    expect(((await rpc("resources/templates/list")).result?.resourceTemplates as { uriTemplate: string }[]).map((t) => t.uriTemplate)).toEqual(["lastro://requirements/{code}", "lastro://deliveries/{code}"]);
    const read = (await rpc("resources/read", { uri: `lastro://requirements/${code}` })).result?.contents as { uri: string; mimeType: string; text: string }[];
    expect(read[0]).toMatchObject({ uri: `lastro://requirements/${code}`, mimeType: "application/json" });
    expect((JSON.parse(read[0]?.text ?? "{}") as { code: string }).code).toBe(code as string);
    expect((await rpc("resources/read", { uri: "lastro://requirements/REQ-ZZZZZ" })).error?.code).toBe(-32002);
    expect((await modern("resources/read", { uri: "lastro://nothing" })).error?.code).toBe(-32602);
    expect((await modern("resources/read", { uri: "lastro://context" })).result).toMatchObject({ resultType: "complete", ttlMs: 0, cacheScope: "private" });
  });

  it("reads each list as a resource, an open delivery included, and a workspace token names its project", async () => {
    const { rpc, source, project, workspace, actor } = await setup();
    await rpc("tools/call", { name: "lastro_propose_requirements", arguments: { requirements: [discountRequirement(source.code)] } });
    const delivery = await deliveriesService.create(project.id, actor, { title: "Discount" });
    const listed = ((await rpc("resources/list")).result?.resources as { uri: string }[]).map((r) => r.uri);
    expect(listed).toContain(`lastro://deliveries/${delivery.code}`);
    expect((await rpc("ping")).result).toEqual({});
    const read = async (uri: string) => JSON.parse(((await rpc("resources/read", { uri })).result?.contents as { text: string }[])[0]?.text ?? "null") as unknown;
    expect(await read("lastro://requirements")).toEqual([expect.objectContaining({ title: "Volume discount on the annual invoice", blockers: expect.any(Array) })]);
    expect(await read("lastro://deliveries")).toEqual([expect.objectContaining({ code: delivery.code, title: "Discount" })]);
    expect(await read("lastro://glossary")).toMatchObject({ terms: expect.any(Array) });
    expect(await read(`lastro://deliveries/${delivery.code}`)).toMatchObject({ code: delivery.code });

    const { token } = await tokensService.create(workspace.id, actor, { name: "every project", kind: "agent" });
    const verified = await tokensService.verify(token);
    const call = (requestedProject: string | null) => handleRpc({ jsonrpc: "2.0", id: 2, method: "resources/read", params: { uri: "lastro://glossary" } }, verified, requestedProject, "s-2");
    await expect(call(null)).rejects.toThrow("add ?project=<key> to the MCP URL");
    expect(((await call(project.key)) as Answer).result?.contents).toHaveLength(1);
  });

  it("offers the six workflows as prompts, with what the person passed", async () => {
    const { rpc } = await setup();
    const prompts = (await rpc("prompts/list")).result?.prompts as { name: string; arguments: { name: string; required: boolean }[] }[];
    expect(prompts.map((p) => p.name)).toEqual([...WORKFLOW_NAMES]);
    expect(prompts.find((p) => p.name === "build")?.arguments).toEqual([expect.objectContaining({ name: "work", required: false })]);
    const build = (await rpc("prompts/get", { name: "build", arguments: { work: "REQ-K7Q2M" } })).result as { messages: { role: string; content: { text: string } }[] };
    expect(build.messages[0]?.role).toBe("user");
    expect(build.messages[0]?.content.text).toContain("# Build: the feature first");
    expect(build.messages[0]?.content.text).toContain("work: REQ-K7Q2M");
    const start = (await rpc("prompts/get", { name: "start" })).result as { messages: { content: { text: string } }[] };
    expect(start.messages[0]?.content.text).toContain("the Lastro intake workflow (the `intake` prompt)");
    expect((await rpc("prompts/get", { name: "deploy" })).error?.code).toBe(-32602);
  });
});
