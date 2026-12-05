import { createFileRoute } from "@tanstack/react-router";
import { handleMcpHttp } from "@/api-lib/mcp/http";

/** MCP over streamable HTTP (JSON responses), authenticated with a Bearer token. */
export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      POST: ({ request }) => handleMcpHttp(request),
      GET: () => new Response(null, { status: 405, headers: { allow: "POST" } }),
    },
  },
});
