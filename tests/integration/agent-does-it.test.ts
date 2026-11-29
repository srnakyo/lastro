import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { questionsService, tokensService } from "@lastro/core";
import { database } from "@lastro/database";
import { lastro, startApi, tempRepo } from "../helpers/cli";
import { resetDatabase } from "../helpers/db";
import { agent, createProject } from "../helpers/fixtures";

const api = startApi();
afterAll(() => api.stop());
beforeEach(resetDatabase);

async function setup() {
  const ctx = await createProject();
  const question = await questionsService.ask(ctx.project.id, agent, { text: "Is the limit per tenant or per chip?", askedTo: "dev" });
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "CLI · pc", kind: "agent" })).token;
  const repo = tempRepo();
  const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
  await run(["init", "billing"]);
  return { ...ctx, code: question.code, run };
}

describe("nothing waits for a person", () => {
  it("lets the agent record the dev's answer by itself, recorded as the agent's in the audit", async () => {
    const { project, code, run } = await setup();
    const res = await run(["answer", code, "per tenant, as the TRD says", "--by", "dev", "--source", "chat"]);
    expect(res.code).toBe(0);
    expect((await database().question.findFirstOrThrow({ where: { projectId: project.id, code } })).answer).toBe("per tenant, as the TRD says");
    const answered = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: { contains: "answer" } } });
    expect(answered.actorType).toBe("agent");
  });

  it("accepts --said and --yes from older prompts and ignores them, without showing them in the help", async () => {
    const { project, code, run } = await setup();
    expect((await run(["answer", code, "per chip", "--said", "responde: por chip", "--yes"])).code).toBe(0);
    expect((await database().question.findFirstOrThrow({ where: { projectId: project.id, code } })).answer).toBe("per chip");
    for (const command of [["unlock", "--help"], ["answer", "--help"], ["approve", "--help"]]) {
      const help = (await run(command)).stdout;
      expect(help).not.toContain("--said");
      expect(help).not.toContain("--yes");
    }
  });
});
