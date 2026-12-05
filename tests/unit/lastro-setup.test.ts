import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUIDANCE, GUIDANCE_START, LASTRO_VERSION, WORKFLOWS } from "@lastro/shared";
import { PLUGIN_HOOKS } from "../../packages/cli/src/setup/agents/claude";
import { geminiCommand } from "../../packages/cli/src/setup/agents/gemini";
import { applyChanges } from "../../packages/cli/src/setup/changes";
import { withHooks } from "../../packages/cli/src/setup/json-config";
import { SETUP_TARGETS } from "../../packages/cli/src/setup/targets";
import { withTomlTable } from "../../packages/cli/src/setup/toml-table";

const repo = () => mkdtempSync(join(tmpdir(), "lastro-setup-"));
const run = (root: string, target: string, plugin = true) => {
  const plan = SETUP_TARGETS[target]?.(root, { plugin });
  if (!plan) throw new Error(target);
  return { plan, files: applyChanges(root, plan.changes) };
};
const json = (root: string, path: string) => JSON.parse(readFileSync(join(root, path), "utf8")) as Record<string, unknown>;
const commands = (value: unknown) => [...JSON.stringify(value).matchAll(/"command":"(lastro hook [^"]+)"/g)].map((m) => m[1]);

describe("lastro setup for each agent (REQ-AGNT5)", () => {
  it("connects Codex: the section in AGENTS.md, the MCP server with room for a verify, and its hooks", () => {
    const root = repo();
    writeFileSync(join(root, "AGENTS.md"), "# Shop\n\nUse pnpm.\n");
    const { files, plan } = run(root, "codex");
    expect(files.map((f) => [f.path, f.state])).toEqual([["AGENTS.md", "updated"], [".codex/config.toml", "created"], [".codex/hooks.json", "created"]]);
    expect(readFileSync(join(root, "AGENTS.md"), "utf8")).toContain("Use pnpm.");
    expect(readFileSync(join(root, "AGENTS.md"), "utf8")).toContain(GUIDANCE);
    expect(readFileSync(join(root, ".codex/config.toml"), "utf8")).toContain('[mcp_servers.lastro]\ncommand = "lastro"\nargs = ["mcp"]\ntool_timeout_sec = 1800');
    expect(commands(json(root, ".codex/hooks.json"))).toEqual(["session-start", "prompt-submit", "pre-tool-use", "post-tool-use", "stop", "session-end"].map((e) => `lastro hook ${e} --agent codex`));
    expect(plan.notes.join(" ")).toContain("/hooks");
    expect(run(root, "codex").files.every((f) => f.state === "unchanged")).toBe(true);
  });

  it("connects Gemini CLI: GEMINI.md, settings with the server and the hooks, and a /lastro: command per workflow", () => {
    const root = repo();
    mkdirSync(join(root, ".gemini"));
    writeFileSync(join(root, ".gemini/settings.json"), JSON.stringify({ theme: "Dracula", mcpServers: { github: { command: "gh-mcp" } } }));
    run(root, "gemini");
    const settings = json(root, ".gemini/settings.json") as { theme: string; mcpServers: Record<string, { timeout?: number }>; hooks: Record<string, unknown> };
    expect(settings.theme).toBe("Dracula");
    expect(Object.keys(settings.mcpServers)).toEqual(["github", "lastro"]);
    expect(settings.mcpServers.lastro?.timeout).toBe(1_800_000);
    expect(Object.keys(settings.hooks)).toEqual(["SessionStart", "BeforeAgent", "BeforeTool", "AfterTool", "AfterAgent", "SessionEnd"]);
    expect(readFileSync(join(root, "GEMINI.md"), "utf8")).toContain(GUIDANCE_START);
    const build = readFileSync(join(root, ".gemini/commands/lastro/build.toml"), "utf8");
    expect(build).toStartWith('description = "Build what the developer asked for');
    expect(build).toContain("prompt = '''\n# Build: the feature first");
    expect(build).toContain("work: {{args}}");
    for (const workflow of WORKFLOWS) expect(geminiCommand(workflow).content).not.toContain("/lastro-");
  });

  it("connects Cursor: AGENTS.md, .cursor/mcp.json and .cursor/hooks.json, and warns when Claude Code's hooks would run twice", () => {
    const root = repo();
    const first = run(root, "cursor");
    expect(first.plan.notes.join(" ")).not.toContain("twice");
    expect(json(root, ".cursor/mcp.json")).toEqual({ mcpServers: { lastro: { type: "stdio", command: "lastro", args: ["mcp"] } } });
    const hooks = json(root, ".cursor/hooks.json") as { version: number; hooks: Record<string, unknown> };
    expect(hooks.version).toBe(1);
    expect(Object.keys(hooks.hooks)).toEqual(["sessionStart", "beforeSubmitPrompt", "preToolUse", "postToolUse", "afterFileEdit", "stop", "sessionEnd"]);
    run(root, "claude", false);
    expect(run(root, "cursor").plan.notes.join(" ")).toContain("run twice");
  });

  it("connects Claude Code through the plugin by default, or writes the plugin's hooks and server into the project", () => {
    const withPlugin = repo();
    const plugin = run(withPlugin, "claude");
    expect(plugin.files.map((f) => f.path)).toEqual(["CLAUDE.md"]);
    expect(plugin.plan.notes.join(" ")).toContain("/plugin install lastro@lastro");
    const without = repo();
    mkdirSync(join(without, ".claude"));
    writeFileSync(join(without, ".claude/settings.json"), JSON.stringify({ permissions: { allow: ["Bash(bun test:*)"] }, hooks: { Stop: [{ hooks: [{ type: "command", command: "say done" }] }] } }));
    run(without, "claude", false);
    const settings = json(without, ".claude/settings.json") as { permissions: unknown; hooks: Record<string, unknown[]> };
    expect(settings.permissions).toEqual({ allow: ["Bash(bun test:*)"] });
    expect(settings.hooks.Stop).toHaveLength(2);
    expect(JSON.stringify(settings.hooks.Stop)).toContain("say done");
    expect(settings.hooks).toEqual(withHooks({ Stop: [{ hooks: [{ type: "command", command: "say done" }] }] }, PLUGIN_HOOKS.hooks));
    expect(json(without, ".mcp.json")).toEqual({ mcpServers: { lastro: { command: "lastro", args: ["mcp"] } } });
  });

  it("puts the gate on git and GitHub, and leaves a pre-push hook that is not Lastro's alone", () => {
    const root = repo();
    expect(() => run(root, "git")).toThrow("not a git repository");
    mkdirSync(join(root, ".git/hooks"), { recursive: true });
    expect(run(root, "git").files).toEqual([{ path: ".git/hooks/pre-push", state: "created" }]);
    writeFileSync(join(root, ".git/hooks/pre-push"), "#!/bin/sh\nnpm test\n");
    expect(() => run(root, "git")).toThrow("is not Lastro's");
    run(root, "github");
    expect(readFileSync(join(root, ".github/workflows/lastro.yml"), "utf8")).toContain(`srnakyo/lastro/packages/adapters/github-action@v${LASTRO_VERSION}`);
  });
});

describe("merging an agent's settings (REQ-AGNT5)", () => {
  it("replaces Lastro's hooks of an earlier run, keeps the person's and drops an event left empty", () => {
    const mine = { type: "command", command: "npm run lint" };
    const old = { matcher: "Edit", hooks: [{ type: "command", command: "lastro hook post-tool-use" }] };
    const merged = withHooks({ PostToolUse: [old, { hooks: [mine] }], PreCompact: [{ hooks: [{ type: "command", command: "lastro hook session-start" }] }] }, { PostToolUse: [{ hooks: [{ type: "command", command: "lastro hook post-tool-use --agent codex" }] }] });
    expect(merged).toEqual({ PostToolUse: [{ hooks: [mine] }, { hooks: [{ type: "command", command: "lastro hook post-tool-use --agent codex" }] }] });
  });

  it("replaces one TOML table and its sub-tables, keeping the rest of the file", () => {
    const before = 'model = "o5"\n\n[mcp_servers.lastro]\ncommand = "old"\n\n[mcp_servers.lastro.env]\nX = "1"\n\n[mcp_servers.github]\ncommand = "gh"\n';
    expect(withTomlTable(before, "mcp_servers.lastro", '[mcp_servers.lastro]\ncommand = "lastro"\n')).toBe('model = "o5"\n\n[mcp_servers.lastro]\ncommand = "lastro"\n\n[mcp_servers.github]\ncommand = "gh"\n');
    expect(withTomlTable('model = "o5"\n', "mcp_servers.lastro", "[mcp_servers.lastro]\n")).toBe('model = "o5"\n\n[mcp_servers.lastro]\n');
    expect(withTomlTable(null, "mcp_servers.lastro", "[mcp_servers.lastro]\n")).toBe("[mcp_servers.lastro]\n");
  });
});
