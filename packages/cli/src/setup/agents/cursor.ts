import { readRepoFile, type SetupPlan } from "../changes";
import { instructionsFile } from "../instructions";
import { jsonText, readJsonObject, withHooks, withMcpServer } from "../json-config";
import { hookCommand, MCP_COMMAND } from "./hook-command";

const command = (event: string, extra: Record<string, unknown> = {}) => ({ command: hookCommand(event, "cursor"), ...extra });

/**
 * Cursor's hooks (Grok Build's Agents Window): edits counted from afterFileEdit, which names the file; a shell
 * command's changes from postToolUse; a stop held back at most three times in a row.
 */
export const CURSOR_HOOKS: Record<string, unknown[]> = {
  sessionStart: [command("session-start")],
  beforeSubmitPrompt: [command("prompt-submit")],
  preToolUse: [command("pre-tool-use", { matcher: "Write|Delete|Shell" })],
  postToolUse: [command("post-tool-use", { matcher: "Shell" })],
  afterFileEdit: [command("post-tool-use")],
  stop: [command("stop", { loop_limit: 3 })],
  sessionEnd: [command("session-end")],
};

/** Cursor: the section in AGENTS.md, the MCP server in .cursor/mcp.json and the hooks in .cursor/hooks.json. */
export function cursorSetup(root: string): SetupPlan {
  const mcp = readJsonObject(".cursor/mcp.json", readRepoFile(root, ".cursor/mcp.json"));
  const hooks = readJsonObject(".cursor/hooks.json", readRepoFile(root, ".cursor/hooks.json"));
  const claudeHooks = (readRepoFile(root, ".claude/settings.json") ?? "").includes('"lastro hook ');
  return {
    target: "cursor",
    changes: [
      instructionsFile(root, "AGENTS.md"),
      { path: ".cursor/mcp.json", content: jsonText({ ...mcp, mcpServers: withMcpServer(mcp.mcpServers, { type: "stdio", ...MCP_COMMAND }) }) },
      { path: ".cursor/hooks.json", content: jsonText({ ...hooks, version: 1, hooks: withHooks(hooks.hooks, CURSOR_HOOKS) }) },
    ],
    notes: [
      "Cursor runs a project's hooks once the workspace is trusted, and asks once to enable the lastro MCP server.",
      ...(claudeHooks ? ["Cursor also runs Claude Code's hooks from .claude/settings.json, where Lastro's are too: turn off third-party configs in Cursor's settings, or Lastro's hooks run twice."] : []),
    ],
  };
}
