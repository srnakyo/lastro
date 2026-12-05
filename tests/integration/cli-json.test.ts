import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { tokensService } from "@lastro/core";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { createProject } from "../helpers/fixtures";
import { EXIT_CODES } from "../../packages/cli/src/exit";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

async function linkedRepo() {
  const ctx = await createProject();
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "cli", kind: "person" })).token;
  const repo = tempRepo();
  const run = (args: string[], url = api.url) => lastro(args, { cwd: repo, url, token });
  expect((await run(["init", "shop"])).code).toBe(0);
  return { run };
}

function exit(name: (typeof EXIT_CODES)[number]["name"]): number {
  const found = EXIT_CODES.find((e) => e.name === name);
  if (!found) throw new Error(`no exit code ${name}`);
  return found.code;
}

describe("--json and the exit codes, the same for every command (REQ-JS0N2)", () => {
  it("answers with one JSON value on stdout, the option before or after the command", async () => {
    const { run } = await linkedRepo();
    const asked = await run(["--json", "ask", "Which currency?"]);
    expect(asked.code).toBe(0);
    expect(JSON.parse(asked.stdout)).toMatchObject({ code: expect.stringMatching(/^Q-/) });
    const pending = await run(["pending", "--json"]);
    expect(Array.isArray(JSON.parse(pending.stdout))).toBe(true);
    const list = await run(["req", "list", "--json"]);
    expect(JSON.parse(list.stdout)).toEqual([]);
    const doctor = await run(["doctor", "--json"]);
    expect(JSON.parse(doctor.stdout)).toEqual({ valid: true, problems: [] });
    // Without --json the same command speaks to a person.
    expect((await run(["doctor"])).stdout).toContain(".lastro/ is valid");
  }, 30_000);

  it("ends with a code for each way it can fail, and with --json says the error as JSON", async () => {
    const { run } = await linkedRepo();
    const missing = await run(["--json", "req", "show", "REQ-ZZZZZ"]);
    expect(missing.code).toBe(exit("REFUSED"));
    expect(JSON.parse(missing.stdout)).toMatchObject({ error: { code: "NOT_FOUND", exit: exit("REFUSED") } });

    const usage = await run(["req", "list", "--nope"]);
    expect(usage.code).toBe(exit("USAGE"));
    expect(usage.stderr).toContain("unknown option");

    const offline = await run(["--json", "pending"], "http://127.0.0.1:9");
    expect(offline.code).toBe(exit("OFFLINE"));
    expect(JSON.parse(offline.stdout).error.code).toBe("OFFLINE");

    const outside = await lastro(["--json", "pending"], { cwd: tempRepo(), url: api.url, token: "lst_x" });
    expect(outside.code).toBe(exit("NOT_SET_UP"));
    expect(JSON.parse(outside.stdout).error.message).toContain("lastro init");
  }, 30_000);

  it("lists its exit codes in the help", async () => {
    const help = await lastro(["--help"], { cwd: tempRepo(), url: api.url, token: "" });
    expect(help.code).toBe(0);
    for (const e of EXIT_CODES) expect(help.stdout).toContain(`  ${e.code}  ${e.meaning}`);
  }, 30_000);
});
