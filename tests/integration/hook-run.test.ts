import { afterAll, afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { handleApi } from "../../apps/web/src/api-lib";
import { EVENT_TIMEOUT_MS } from "../../packages/cli/src/hooks/hook-context";
import { runHook } from "../../packages/cli/src/hooks/run";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { createProject } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

// The hooks run in this process: the login comes from the environment, and no stored login is read.
const ENV = ["LASTRO_URL", "LASTRO_TOKEN", "XDG_CONFIG_HOME"] as const;
const saved = Object.fromEntries(ENV.map((name) => [name, process.env[name]]));
afterEach(() => {
  for (const name of ENV) Reflect.deleteProperty(process.env, name);
  Object.assign(process.env, Object.fromEntries(Object.entries(saved).filter(([, value]) => value !== undefined)));
});

/** A git repository set up for Lastro as project "shop", and this process logged in to the test server. */
async function setup() {
  const ctx = await createProject();
  const { token } = await tokensService.create(ctx.workspace.id, ctx.actor, { name: "agent", kind: "agent" });
  const repo = tempRepo();
  execFileSync("git", ["init", "-q"], { cwd: repo });
  await lastro(["init", "shop"], { cwd: repo, url: api.url, token });
  Object.assign(process.env, { LASTRO_URL: api.url, LASTRO_TOKEN: token, XDG_CONFIG_HOME: join(repo, ".config") });
  return repo;
}

/** Runs a hook on the JSON an agent sends; what it answered on stdout, line by line. */
async function hook(name: string, input: Record<string, unknown> | string, agent = "claude") {
  const lines: string[] = [];
  const write = spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => (lines.push(String(chunk).trim()), true));
  try {
    await runHook(name, agent, typeof input === "string" ? input : JSON.stringify(input));
  } finally {
    write.mockRestore();
  }
  return lines;
}

const events = async () => (await database().agentEvent.findMany({ orderBy: { createdAt: "asc" } })).map((e) => ({ kind: e.kind, payload: e.payload as Record<string, unknown> }));

describe("an agent's hooks, run on the JSON it sends (REQ-AGNT5)", () => {
  it("start a session with the project's context, and record the prompts, the files edited or changed by a command, and the end", async () => {
    const repo = await setup();
    const session = { session_id: "s-1", cwd: repo };
    const [start] = await hook("session-start", { ...session, source: "startup" });
    expect(JSON.parse(start ?? "{}")).toMatchObject({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: expect.stringContaining("Lastro") } });
    expect(await hook("prompt-submit", session)).toEqual([]);

    mkdirSync(join(repo, "src"));
    const edit = { ...session, tool_name: "Write", tool_use_id: "t-1", tool_input: { file_path: join(repo, "src", "a.ts"), content: "export const a = 1;\n" } };
    expect(await hook("pre-tool-use", edit)).toEqual([]);
    writeFileSync(join(repo, "src", "a.ts"), "export const a = 1;\n");
    await hook("post-tool-use", edit);
    const shell = { ...session, tool_name: "Bash", tool_use_id: "t-2", tool_input: { command: "echo 2 > src/b.ts" } };
    expect(await hook("pre-tool-use", shell)).toEqual([]);
    writeFileSync(join(repo, "src", "b.ts"), "2\n");
    await hook("post-tool-use", shell);
    await hook("stop", session);
    await hook("session-end", { ...session, reason: "exit" });

    const seen = await events();
    expect(seen.map((e) => e.kind)).toEqual(expect.arrayContaining(["session.start", "session.prompt", "file.edit", "session.end"]));
    expect(seen.filter((e) => e.kind === "file.edit").map((e) => e.payload.file)).toEqual(["src/a.ts", "src/b.ts"]);
  });

  it("refuse an edit to the .lastro/ export in each agent's format, and record the refusal", async () => {
    const repo = await setup();
    const target = join(repo, ".lastro", "lastro.yml");
    const [claude] = await hook("pre-tool-use", { session_id: "s-1", cwd: repo, tool_name: "Edit", tool_input: { file_path: target, old_string: "shop", new_string: "other" } });
    expect(JSON.parse(claude ?? "{}")).toMatchObject({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny" } });
    const [gemini] = await hook("pre-tool-use", { session_id: "s-2", cwd: repo, hook_event_name: "BeforeTool", tool_name: "write_file", tool_input: { file_path: target, content: "project: other\n" } }, "gemini");
    expect(JSON.parse(gemini ?? "{}")).toMatchObject({ decision: "deny", reason: expect.stringContaining(".lastro/") });
    expect((await events()).filter((e) => e.kind === "tool.denied").map((e) => e.payload.tool)).toEqual(["Edit", "Write"]);
  });

  it("answer the agent without waiting long on a server that does not take its events", async () => {
    const repo = await setup();
    const held: (() => void)[] = [];
    const hold = () => new Promise<Response>((resolve) => void held.push(() => resolve(Response.json({ ok: true }))));
    const slow = Bun.serve({ port: 0, fetch: (request) => (new URL(request.url).pathname.endsWith("/agent-events") ? hold() : handleApi(request)) });
    process.env.LASTRO_URL = `http://localhost:${slow.port}`;
    try {
      const started = Date.now();
      const [denied] = await hook("pre-tool-use", { session_id: "s-1", cwd: repo, tool_name: "Edit", tool_input: { file_path: join(repo, ".lastro", "lastro.yml"), old_string: "shop", new_string: "other" } });
      expect(JSON.parse(denied ?? "{}")).toMatchObject({ hookSpecificOutput: { permissionDecision: "deny" } });
      expect(held).toHaveLength(2);
      expect(Date.now() - started).toBeLessThan(2 * EVENT_TIMEOUT_MS + 2_000);
    } finally {
      for (const release of held) release();
      void slow.stop(true);
    }
  });

  it("let the agent go on when the server does not answer, the JSON or a kept run is broken, or this machine has no login", async () => {
    const repo = await setup();
    process.env.LASTRO_URL = "http://lastro.invalid";
    const [offline] = await hook("session-start", { session_id: "s-1", cwd: repo, source: "startup" });
    expect(offline).toContain("lastro verify still runs on this machine");

    const stderr: string[] = [];
    const write = spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => (stderr.push(String(chunk)), true));
    try {
      expect(await hook("pre-tool-use", { session_id: "s-2", cwd: repo, tool_name: "Write", tool_input: { file_path: join(repo, "a.ts") } })).toEqual([]);
      expect(await hook("pre-tool-use", "{broken")).toEqual([]);
    } finally {
      write.mockRestore();
    }
    expect(stderr).toEqual([expect.stringContaining("lastro hook pre-tool-use: the Lastro server at http://lastro.invalid does not answer"), expect.stringMatching(/^lastro hook pre-tool-use: /)]);

    process.env.LASTRO_URL = api.url;
    mkdirSync(join(repo, ".lastro", ".out", "outbox"), { recursive: true });
    writeFileSync(join(repo, ".lastro", ".out", "outbox", "1-shop.json"), "{a run cut short");
    const [context] = await hook("session-start", { session_id: "s-3", cwd: repo, source: "startup" });
    expect(context).toContain("additionalContext");
    const [hint] = await hook("session-start", { session_id: "s-6", cwd: tempRepo(), source: "startup" }, "gemini");
    expect(JSON.parse(hint ?? "{}")).toMatchObject({ hookSpecificOutput: { additionalContext: expect.stringContaining("this folder is not a Lastro project yet") } });

    delete process.env.LASTRO_URL;
    delete process.env.LASTRO_TOKEN;
    expect(await hook("session-start", { session_id: "s-4", cwd: repo, source: "startup" })).toEqual([]);
    expect(await hook("session-start", { session_id: "s-5", cwd: tempRepo(), source: "startup" })).toEqual([]);
    await expect(runHook("deploy", "claude", "")).rejects.toThrow("unknown hook deploy");
  });
});
