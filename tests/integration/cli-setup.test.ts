import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tokensService } from "@lastro/core";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { createProject } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

async function setup() {
  const ctx = await createProject();
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "agent", kind: "agent" })).token;
  const repo = tempRepo();
  const run = (args: string[], stdin?: string, cwd = repo) => lastro(args, { cwd, url: api.url, token, stdin });
  return { repo, run };
}

const toExport = (repo: string) => join(repo, ".lastro", "lastro.yml");

describe("lastro setup, then the agent's own hooks guard the work (REQ-AGNT5)", () => {
  it("sets Codex up and refuses its patch to the .lastro/ export, in Codex's format", async () => {
    const { repo, run } = await setup();
    await run(["init", "shop"]);
    const done = await run(["setup", "codex"]);
    expect(done.code).toBe(0);
    expect(done.stdout).toContain("created   .codex/hooks.json");
    expect(existsSync(join(repo, ".codex", "config.toml"))).toBe(true);
    const patch = `*** Begin Patch\n*** Update File: .lastro/lastro.yml\n@@\n-project: shop\n+project: other\n*** End Patch`;
    const hook = await run(["hook", "pre-tool-use", "--agent", "codex"], JSON.stringify({ session_id: "s-1", cwd: repo, hook_event_name: "PreToolUse", tool_name: "apply_patch", tool_use_id: "t-1", tool_input: { command: patch } }));
    expect(JSON.parse(hook.stdout)).toMatchObject({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny" } });
    const json = await run(["setup", "codex", "--json"]);
    expect((JSON.parse(json.stdout) as { files: { state: string }[] }).files.every((f) => f.state === "unchanged")).toBe(true);
  }, 30_000);

  it("refuses the same edit from Gemini CLI and Cursor, each in its agent's words", async () => {
    const { repo, run } = await setup();
    await run(["init", "shop"]);
    const gemini = await run(["hook", "pre-tool-use", "--agent", "gemini"], JSON.stringify({ session_id: "s-2", cwd: repo, hook_event_name: "BeforeTool", tool_name: "write_file", tool_input: { file_path: toExport(repo), content: "project: other\n" } }));
    expect(JSON.parse(gemini.stdout)).toMatchObject({ decision: "deny", reason: expect.stringContaining(".lastro/") });
    const cursor = await run(["hook", "pre-tool-use", "--agent", "cursor"], JSON.stringify({ conversation_id: "c-3", cwd: repo, hook_event_name: "preToolUse", tool_name: "Write", tool_use_id: "t-3", tool_input: { file_path: toExport(repo) } }));
    expect(JSON.parse(cursor.stdout)).toMatchObject({ permission: "deny", agent_message: expect.stringContaining(".lastro/") });
    const allowed = await run(["hook", "pre-tool-use", "--agent", "cursor"], JSON.stringify({ conversation_id: "c-3", cwd: repo, tool_name: "Write", tool_input: { file_path: join(repo, "src", "a.ts") } }));
    expect(allowed.stdout).toBe("");
  }, 30_000);

  it("tells an agent in a folder that is not a Lastro project how it starts one, in the way that agent calls it", async () => {
    const { run } = await setup();
    const folder = tempRepo();
    const gemini = await run(["hook", "session-start", "--agent", "gemini"], JSON.stringify({ session_id: "s-4", cwd: folder, source: "startup" }), folder);
    expect((JSON.parse(gemini.stdout) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext).toContain("/lastro:start");
    const cursor = await run(["hook", "session-start", "--agent", "cursor"], JSON.stringify({ session_id: "s-5", workspace_roots: [folder] }), folder);
    expect((JSON.parse(cursor.stdout) as { additional_context: string }).additional_context).toContain("the Lastro start workflow");
    const setupFirst = await run(["setup", "gemini"], undefined, folder);
    expect(setupFirst.code).toBe(0);
    expect(existsSync(join(folder, ".gemini", "commands", "lastro", "start.toml"))).toBe(true);
  }, 30_000);
});
