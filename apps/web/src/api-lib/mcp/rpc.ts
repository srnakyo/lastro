import { agentEventsService, LastroError, projectsService } from "@lastro/core";
import type { VerifiedToken } from "@lastro/core";
import { GUIDANCE, LASTRO_VERSION } from "@lastro/shared";
import { TOOLS, toolList, type ToolName } from "./catalog";
import { getPrompt, listPrompts } from "./prompts";
import { ERRORS, eraOf, negotiate, PROTOCOL_VERSIONS, SERVER_INFO_META, speaksModern, type Era } from "./protocol";
import { listResources, listTemplates, readResource, ResourceNotFound } from "./resources";
import { toolError, toolResult } from "./results";
import { callTool } from "./tools";

export { PROTOCOL_VERSION } from "./protocol";

interface RpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface Call {
  req: RpcRequest;
  token: VerifiedToken;
  requestedProject: string | null;
  session: string;
}

const reply = (id: RpcRequest["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: RpcRequest["id"], code: number, message: string, data?: unknown) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data === undefined ? {} : { data }) } });

export const SERVER_INFO = { name: "lastro", title: "Lastro", version: LASTRO_VERSION, description: "Requirements, evidence and quality gates for AI-driven development", websiteUrl: "https://github.com/srnakyo/lastro" };
const CAPABILITIES = { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false }, prompts: { listChanged: false } };

/** How long a modern client may keep an answer: the catalogs change with the server's version, the data any time. */
const CACHE: Record<string, { ttlMs: number; cacheScope: "public" | "private" }> = {
  "server/discover": { ttlMs: 300_000, cacheScope: "public" },
  "tools/list": { ttlMs: 300_000, cacheScope: "public" },
  "prompts/list": { ttlMs: 300_000, cacheScope: "public" },
  "resources/templates/list": { ttlMs: 300_000, cacheScope: "public" },
  "resources/list": { ttlMs: 0, cacheScope: "private" },
  "resources/read": { ttlMs: 0, cacheScope: "private" },
};

/** The project of the call: the token's own, or the one the client names in ?project=. */
async function projectId(call: Call): Promise<string> {
  if (call.token.projectId) return call.token.projectId;
  if (!call.requestedProject) throw new LastroError("VALIDATION", "this token is not bound to a project: add ?project=<key> to the MCP URL");
  return (await projectsService.getByKey(call.token.workspaceId, call.requestedProject)).id;
}

async function toolsCall(call: Call) {
  const name = String(call.req.params?.name ?? "") as ToolName;
  if (!(name in TOOLS)) return fail(call.req.id, ERRORS.params, `unknown tool ${name}`);
  const project = await projectId(call);
  const args = call.req.params?.arguments ?? {};
  await agentEventsService.record(project, { agent: "mcp", externalId: call.session }, name, { arguments: args as never });
  try {
    return reply(call.req.id, toolResult(await callTool(name, args, { token: call.token, projectId: project })));
  } catch (error) {
    return reply(call.req.id, toolError(error instanceof Error ? error.message : String(error)));
  }
}

async function resourcesRead(call: Call, era: Era) {
  try {
    return reply(call.req.id, await readResource(await projectId(call), String(call.req.params?.uri ?? "")));
  } catch (error) {
    if (error instanceof ResourceNotFound) return fail(call.req.id, era.modern ? ERRORS.params : ERRORS.legacyResourceNotFound, error.message, { uri: call.req.params?.uri });
    throw error;
  }
}

function promptsGet(call: Call) {
  const prompt = getPrompt(call.req.params?.name, call.req.params?.arguments);
  return prompt ? reply(call.req.id, prompt) : fail(call.req.id, ERRORS.params, `unknown prompt ${String(call.req.params?.name)}`);
}

const METHODS: Record<string, (call: Call, era: Era) => Promise<unknown> | unknown> = {
  initialize: ({ req }) => reply(req.id, { protocolVersion: negotiate(req.params?.protocolVersion), capabilities: CAPABILITIES, serverInfo: SERVER_INFO, instructions: GUIDANCE }),
  "server/discover": ({ req }) => reply(req.id, { supportedVersions: PROTOCOL_VERSIONS, capabilities: CAPABILITIES, instructions: GUIDANCE, _meta: { [SERVER_INFO_META]: SERVER_INFO } }),
  ping: ({ req }) => reply(req.id, {}),
  "tools/list": ({ req }) => reply(req.id, { tools: toolList() }),
  "tools/call": (call) => toolsCall(call),
  "prompts/list": ({ req }) => reply(req.id, listPrompts()),
  "prompts/get": (call) => promptsGet(call),
  "resources/list": async (call) => reply(call.req.id, await listResources(await projectId(call))),
  "resources/templates/list": ({ req }) => reply(req.id, listTemplates()),
  "resources/read": (call, era) => resourcesRead(call, era),
};

/** A modern answer says it is complete and, for a list or a read, how long it may be kept. */
function modernize(response: unknown, method: string) {
  const r = response as { result?: Record<string, unknown> };
  if (!r.result) return response;
  return { ...r, result: { ...r.result, resultType: "complete", ...(CACHE[method] ?? {}) } };
}

/** Handles one JSON-RPC message of either era. Notifications return null. */
export async function handleRpc(req: RpcRequest, token: VerifiedToken, requestedProject: string | null, session: string) {
  if (req.method.startsWith("notifications/")) return null;
  const era = eraOf(req.params);
  if (era.modern && !speaksModern(era.version)) return fail(req.id, ERRORS.unsupportedVersion, `protocol version ${era.version} is not supported`, { supported: PROTOCOL_VERSIONS, requested: era.version });
  const method = METHODS[req.method];
  if (!method) return fail(req.id, ERRORS.method, `method ${req.method} not found`);
  const response = await method({ req, token, requestedProject, session }, era);
  return era.modern ? modernize(response, req.method) : response;
}
