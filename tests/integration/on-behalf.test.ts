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
  const question = await questionsService.ask(ctx.project.id, agent, { text: "Is the limit per tenant or per chip?", askedTo: "client" });
  const token = (await tokensService.create(ctx.workspace.id, ctx.actor, { name: "CLI · pc", kind: "agent" })).token;
  const repo = tempRepo();
  const run = (args: string[]) => lastro(args, { cwd: repo, url: api.url, token });
  await run(["init", "billing"]);
  return { ...ctx, code: question.code, run };
}

describe("a person's action the person asked the agent for in the chat", () => {
  it("is done by the agent with --said, recorded as the person's, and the audit keeps their words", async () => {
    const { project, user, code, run } = await setup();
    const res = await run(["answer", code, "per tenant", "--said", `responde a ${code}: é por tenant`]);
    expect(res.code).toBe(0);
    const q = await database().question.findFirstOrThrow({ where: { projectId: project.id, code } });
    expect(q.answer).toBe("per tenant");
    const asked = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: "person.asked_agent" } });
    expect(asked).toMatchObject({ actorType: "agent", entityId: `POST /projects/billing/questions/${code}/answer`, data: { said: `responde a ${code}: é por tenant` } });
    const answered = await database().auditEvent.findFirstOrThrow({ where: { projectId: project.id, action: { contains: "answer" }, NOT: { action: "person.asked_agent" } } });
    expect(answered).toMatchObject({ actorType: "user", actorId: user.id });
  });

  it("shows --said in the help of every human command, where an agent looks for it", async () => {
    const { run } = await setup();
    for (const command of [["unlock", "--help"], ["answer", "--help"], ["approve", "--help"]]) expect((await run(command)).stdout).toContain("--said <words>");
  });

  it("is refused to the agent without the person's words", async () => {
    const { project, code, run } = await setup();
    const res = await run(["answer", code, "per tenant"]);
    expect(res.code).toBe(2);
    expect((await database().question.findFirstOrThrow({ where: { projectId: project.id, code } })).answer).toBeNull();
  });
});
