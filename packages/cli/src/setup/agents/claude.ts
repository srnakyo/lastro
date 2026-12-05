import { readRepoFile, type SetupPlan } from "../changes";
import { instructionsFile } from "../instructions";
import { jsonText, readJsonObject, withHooks, withMcpServer } from "../json-config";
import { hookCommand, MCP_COMMAND } from "./hook-command";

const command = (event: string, timeout: number) => ({ type: "command", command: hookCommand(event, "claude"), timeout });

/** Claude Code's hooks: the plugin's hooks.json is written from these (scripts/agent-kit.ts). */
export const CLAUDE_HOOKS: Record<string, unknown[]> = {
  SessionStart: [{ matcher: "startup|resume|clear|compact", hooks: [command("session-start", 20)] }],
  UserPromptSubmit: [{ hooks: [command("prompt-submit", 10)] }],
  PreToolUse: [{ matcher: "Bash|Edit|Write|MultiEdit|NotebookEdit", hooks: [command("pre-tool-use", 15)] }],
  PostToolUse: [{ matcher: "Bash|Edit|Write|MultiEdit|NotebookEdit", hooks: [command("post-tool-use", 15)] }],
  Stop: [{ hooks: [command("stop", 60)] }],
  SessionEnd: [{ hooks: [command("session-end", 10)] }],
};

export const PLUGIN_HOOKS = {
  description: "Lastro: context at session start and after compaction, guards on tools, touched files, the gate on stop, and what runs now (turns, a sign of life, the session's end).",
  hooks: CLAUDE_HOOKS,
};

/**
 * Claude Code. The plugin brings the hooks, the MCP server and the skills, so by default setup writes only the
 * section in CLAUDE.md and says how to install the plugin. Without the plugin, the hooks go in
 * .claude/settings.json and the server in .mcp.json (no skills: the workflows come as the server's prompts).
 */
export function claudeSetup(root: string, options: { plugin: boolean }): SetupPlan {
  const changes = [instructionsFile(root, "CLAUDE.md")];
  if (options.plugin) {
    return { target: "claude", changes, notes: ["Install the plugin in Claude Code, once per machine: /plugin marketplace add srnakyo/lastro, then /plugin install lastro@lastro. It brings the hooks, the lastro MCP server and the skills /lastro:start, /lastro:build and the others."] };
  }
  const settings = readJsonObject(".claude/settings.json", readRepoFile(root, ".claude/settings.json"));
  const mcp = readJsonObject(".mcp.json", readRepoFile(root, ".mcp.json"));
  changes.push({ path: ".claude/settings.json", content: jsonText({ ...settings, hooks: withHooks(settings.hooks, CLAUDE_HOOKS) }) });
  changes.push({ path: ".mcp.json", content: jsonText({ ...mcp, mcpServers: withMcpServer(mcp.mcpServers, MCP_COMMAND) }) });
  return { target: "claude", changes, notes: ["Claude Code asks once to trust the project's MCP server: accept lastro. Do not install the plugin as well, or each hook would run twice."] };
}
