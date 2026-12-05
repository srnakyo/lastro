import { readRepoFile, type SetupPlan } from "../changes";
import { instructionsFile } from "../instructions";
import { jsonText, readJsonObject, withHooks } from "../json-config";
import { withTomlTable } from "../toml-table";
import { hookCommand, VERIFY_TIMEOUT_SECONDS } from "./hook-command";

const command = (event: string, timeout?: number) => ({ type: "command", command: hookCommand(event, "codex"), ...(timeout ? { timeout } : {}) });

/** Codex's hooks: Claude Code's events and answers. A file edit is apply_patch; SessionEnd may take 3 s at most. */
export const CODEX_HOOKS: Record<string, unknown[]> = {
  SessionStart: [{ matcher: "startup|resume|clear|compact", hooks: [command("session-start", 20)] }],
  UserPromptSubmit: [{ hooks: [command("prompt-submit", 10)] }],
  PreToolUse: [{ matcher: "^(apply_patch|Bash)$", hooks: [command("pre-tool-use", 15)] }],
  PostToolUse: [{ matcher: "^(apply_patch|Bash)$", hooks: [command("post-tool-use", 15)] }],
  Stop: [{ hooks: [command("stop", 60)] }],
  SessionEnd: [{ hooks: [command("session-end", 3)] }],
};

export const CODEX_MCP = `[mcp_servers.lastro]
command = "lastro"
args = ["mcp"]
tool_timeout_sec = ${VERIFY_TIMEOUT_SECONDS}
`;

/** OpenAI Codex: the section in AGENTS.md, the MCP server in .codex/config.toml and the hooks in .codex/hooks.json. */
export function codexSetup(root: string): SetupPlan {
  const hooks = readJsonObject(".codex/hooks.json", readRepoFile(root, ".codex/hooks.json"));
  return {
    target: "codex",
    changes: [
      instructionsFile(root, "AGENTS.md"),
      { path: ".codex/config.toml", content: withTomlTable(readRepoFile(root, ".codex/config.toml"), "mcp_servers.lastro", CODEX_MCP) },
      { path: ".codex/hooks.json", content: jsonText({ ...hooks, hooks: withHooks(hooks.hooks, CODEX_HOOKS) }) },
    ],
    notes: ["Codex reads a project's .codex/ only once you trust the project, and asks you to review new hooks once: open /hooks in Codex and trust Lastro's."],
  };
}
