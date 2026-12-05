import type { ToolCall } from "../guard";
import { claude } from "./claude";
import type { Dialect, HookInput } from "./types";

type Raw = Record<string, unknown> & { tool_name?: string; tool_input?: Record<string, unknown>; cwd?: string };

/** Gemini CLI's tools in Claude Code's terms: the shell is Bash, write_file a Write, replace an Edit. */
function asClaudeCall(raw: Raw): Partial<ToolCall> {
  const input = raw.tool_input ?? {};
  if (raw.tool_name === "run_shell_command") return { tool_name: "Bash", tool_input: { command: input.command } };
  if (raw.tool_name === "write_file") return { tool_name: "Write", tool_input: { file_path: input.file_path, content: input.content } };
  if (raw.tool_name === "replace") {
    const many = typeof input.expected_replacements === "number" && input.expected_replacements > 1;
    return { tool_name: "Edit", tool_input: { file_path: input.file_path, old_string: input.old_string, new_string: input.new_string, replace_all: many } };
  }
  return { tool_name: raw.tool_name, tool_input: input };
}

/**
 * Gemini CLI: Claude Code's session context, its own tools and decisions. A refusal and a stop held back are both
 * `decision: deny` (BeforeTool refuses the tool, AfterAgent sends the reason back as a new prompt).
 */
export const gemini: Dialect = {
  ...claude,
  agent: "gemini-cli",
  workflowRef: (name) => `/lastro:${name}`,
  input: (raw) => ({ ...(raw as HookInput), ...asClaudeCall(raw as Raw) }),
  deny: (reason) => ({ decision: "deny", reason }),
  block: (reason) => ({ decision: "deny", reason }),
};
