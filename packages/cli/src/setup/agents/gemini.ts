import { WORKFLOWS, workflowMarkdown, type Workflow } from "@lastro/shared";
import { readRepoFile, type FileChange, type SetupPlan } from "../changes";
import { instructionsFile } from "../instructions";
import { jsonText, readJsonObject, withHooks, withMcpServer } from "../json-config";
import { hookCommand, MCP_COMMAND, VERIFY_TIMEOUT_SECONDS } from "./hook-command";

const command = (event: string, seconds: number) => ({ type: "command", command: hookCommand(event, "gemini"), timeout: seconds * 1000 });

/** Gemini CLI's hooks, timeouts in milliseconds: the turn's end is AfterAgent, a prompt sent is BeforeAgent. */
export const GEMINI_HOOKS: Record<string, unknown[]> = {
  SessionStart: [{ hooks: [command("session-start", 20)] }],
  BeforeAgent: [{ hooks: [command("prompt-submit", 10)] }],
  BeforeTool: [{ matcher: "write_file|replace|run_shell_command", hooks: [command("pre-tool-use", 15)] }],
  AfterTool: [{ matcher: "write_file|replace|run_shell_command", hooks: [command("post-tool-use", 15)] }],
  AfterAgent: [{ hooks: [command("stop", 60)] }],
  SessionEnd: [{ hooks: [command("session-end", 10)] }],
};

const literal = (text: string) => {
  if (text.includes("'''")) throw new Error("a workflow cannot hold ''' in a Gemini command");
  return `'''\n${text}'''`;
};

/** A workflow as a Gemini CLI command: .gemini/commands/lastro/build.toml is /lastro:build. */
export function geminiCommand(workflow: Workflow): FileChange {
  const prompt = `${workflowMarkdown(workflow, (name) => `/lastro:${name}`)}${workflow.argument ? `\n${workflow.argument.name}: {{args}}\n` : ""}`;
  return { path: `.gemini/commands/lastro/${workflow.name}.toml`, content: `description = ${JSON.stringify(workflow.description)}\nprompt = ${literal(prompt)}\n` };
}

/** Gemini CLI: the section in GEMINI.md, the MCP server and the hooks in .gemini/settings.json, a command per workflow. */
export function geminiSetup(root: string): SetupPlan {
  const settings = readJsonObject(".gemini/settings.json", readRepoFile(root, ".gemini/settings.json"));
  const server = { ...MCP_COMMAND, timeout: VERIFY_TIMEOUT_SECONDS * 1000 };
  return {
    target: "gemini",
    changes: [
      instructionsFile(root, "GEMINI.md"),
      { path: ".gemini/settings.json", content: jsonText({ ...settings, mcpServers: withMcpServer(settings.mcpServers, server), hooks: withHooks(settings.hooks, GEMINI_HOOKS) }) },
      ...WORKFLOWS.map(geminiCommand),
    ],
    notes: ["Gemini CLI warns once about the project's new hooks. With folder trust on, trust this folder so it reads .gemini/settings.json."],
  };
}
