import type { ToolCall } from "../guard";
import type { Dialect, HookInput } from "./types";

type Raw = Record<string, unknown> & { tool_name?: string; tool_input?: Record<string, unknown>; cwd?: string; workspace_roots?: string[]; file_path?: string };

const text = (...values: unknown[]) => values.find((v): v is string => typeof v === "string");

/** Cursor's tools in Claude Code's terms. afterFileEdit names the edited file with no tool: it counts as a Write. */
function asClaudeCall(raw: Raw): Partial<ToolCall> {
  const input = raw.tool_input ?? {};
  if (raw.tool_name === "Shell") return { tool_name: "Bash", tool_input: { command: input.command } };
  const file = text(input.file_path, input.path, input.target_file, raw.tool_name ? undefined : raw.file_path);
  if (raw.tool_name === "Delete") return { tool_name: "Write", tool_input: { file_path: file, content: "" } };
  if (raw.tool_name === "Write" || (!raw.tool_name && file)) {
    const content = text(input.content, input.contents);
    return { tool_name: "Write", tool_input: { file_path: file, ...(content === undefined ? {} : { content }) } };
  }
  return { tool_name: raw.tool_name, tool_input: input };
}

/**
 * Cursor (Grok Build's Agents Window): its own fields and answers. The session is the conversation, the context
 * goes in additional_context, a refusal says permission deny, and a stop held back sends a follow-up message.
 */
export const cursor: Dialect = {
  agent: "cursor",
  workflowRef: (name) => `the Lastro ${name} workflow (the \`${name}\` prompt of the lastro MCP server)`,
  input: (raw) => {
    const r = raw as Raw;
    const cwd = text(r.tool_input?.working_directory, r.cwd, r.workspace_roots?.[0]);
    return { ...(raw as HookInput), session_id: text(r.conversation_id, r.session_id), ...(cwd ? { cwd } : {}), ...asClaudeCall(r) };
  },
  context: (additional) => ({ additional_context: additional }),
  deny: (reason) => ({ permission: "deny", user_message: reason, agent_message: reason }),
  block: (reason) => ({ followup_message: reason }),
  // A stop hook in Cursor can only send a follow-up, which would keep the agent going: the warning is not said.
  warn: () => null,
};
