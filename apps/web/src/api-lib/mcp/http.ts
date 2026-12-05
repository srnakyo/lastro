import { authenticate, errorResponse, json } from "../http";
import { ERRORS, eraOf, speaks } from "./protocol";
import { handleRpc } from "./rpc";

interface Message {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const refuse = (id: Message["id"], code: number, message: string, data?: unknown) => json({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data === undefined ? {} : { data }) } }, 400);

/** A modern request names its version twice, in the header and in `_meta`: they must agree. */
function mismatch(message: Message, header: string | null): string | null {
  const era = eraOf(message.params);
  return era.modern && header !== null && header !== era.version ? `MCP-Protocol-Version says ${header} but the request says ${era.version}` : null;
}

/** An error the HTTP transport answers with 400: a version this server does not speak, or headers that disagree. */
const badRequest = (r: unknown) => [ERRORS.unsupportedVersion, ERRORS.headerMismatch].includes((r as { error?: { code: number } }).error?.code as never);

/**
 * MCP over streamable HTTP, answered as JSON, authenticated with a Bearer token. Up to 2025-11-25 the session id
 * travels in Mcp-Session-Id; a modern client sends none and each request stands alone.
 */
export async function handleMcpHttp(request: Request): Promise<Response> {
  try {
    const token = await authenticate(request);
    const header = request.headers.get("mcp-protocol-version");
    if (!speaks(header)) return refuse(null, ERRORS.unsupportedVersion, `protocol version ${header} is not supported`);
    const url = new URL(request.url);
    const session = request.headers.get("mcp-session-id") ?? crypto.randomUUID();
    const message = (await request.json()) as Message | Message[];
    const batch = Array.isArray(message) ? message : [message];
    for (const m of batch) {
      const wrong = mismatch(m, header);
      if (wrong) return refuse(m.id, ERRORS.headerMismatch, wrong);
    }
    const results = (await Promise.all(batch.map((m) => handleRpc(m, token, url.searchParams.get("project"), session)))).filter((r) => r !== null);
    if (results.length === 0) return new Response(null, { status: 202, headers: { "mcp-session-id": session } });
    const response = json(Array.isArray(message) ? results : results[0], results.some(badRequest) ? 400 : 200);
    response.headers.set("mcp-session-id", session);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
