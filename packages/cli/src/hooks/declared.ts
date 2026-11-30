import type { ToolCall } from "./guard";

const CODE = /REQ-[0-9A-Z]{5}(?![0-9A-Za-z])/i;
const CLI_DECLARE = /\blastro\s+req\s+(?:start|work)\s+(REQ-[0-9A-Z]{5})(?![0-9A-Za-z])/i;
/** lastro_start, under whatever name the MCP server has in the client (mcp__lastro__…, mcp__plugin_lastro_lastro__…). */
const MCP_DECLARE = /(?:^|__)lastro_start$/;

/**
 * The requirement a tool call says the agent works on now: `lastro req start` or `lastro req work` in a shell
 * command, or the lastro_start MCP tool. Null for any other call.
 */
export function declaredRequirement(call: Pick<ToolCall, "tool_name" | "tool_input">): string | null {
  if (call.tool_name === "Bash") {
    const command = typeof call.tool_input.command === "string" ? call.tool_input.command : "";
    return CLI_DECLARE.exec(command)?.[1]?.toUpperCase() ?? null;
  }
  if (!MCP_DECLARE.test(call.tool_name)) return null;
  const code = call.tool_input.code;
  return typeof code === "string" && CODE.test(code) ? code.toUpperCase() : null;
}
