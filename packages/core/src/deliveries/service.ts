import {
  deliveryAnswerSchema, deliveryBackSchema, deliveryCheckAllSchema, deliveryCheckSchema, deliveryCritiqueSchema, deliveryInputSchema, deliveryItemsSchema, deliveryMergeOkSchema, deliveryNextSchema, deliveryPlanSchema, deliveryVerdictSchema,
  type Actor, type DeliveryAnswerInput, type DeliveryBackInput, type DeliveryCheckInput, type DeliveryCritiqueInput, type DeliveryInput, type DeliveryItemsInput, type DeliveryMergeOkInput, type DeliveryNextInput, type DeliveryPlanInput,
  type DeliveryProductionInput, type DeliveryPullRequestInput, type DeliveryStage, type DeliveryVerdictInput,
} from "@lastro/shared";
import { newCode } from "../codes/generate";
import { db, transaction, type Tx } from "../db";
import { LastroError } from "../errors";
import { loadScope, type ProjectScope } from "../scope/project-scope";
import { advance } from "./advance";
import { recordAllPassed, recordCheck } from "./checks";
import { recordCritique } from "./critiques";
import { moveTo, recordEvent, type DeliveryRef } from "./events";
import { changeItems, planWaves } from "./items";
import { loadDelivery } from "./load";
import { openNextLoop } from "./loop";
import { recordProduction } from "./production";
import { pullRequestOf, recordMergeOk, recordPullRequest } from "./pull-request";
import { opensLoop, stageIndex } from "./stages";
import { toDeliveryView } from "./view";

/** Loads a delivery for a change: its scope, the row, and a reference the events use. */
async function forChange(tx: Tx, projectId: string, code: string) {
  const scope = await loadScope(tx, projectId);
  const loaded = await loadDelivery(tx, projectId, code);
  const ref: DeliveryRef = { id: loaded.delivery.id, code, stage: loaded.delivery.stage, loop: loaded.delivery.loop };
  return { scope, loaded, ref };
}

/** Runs a change of a delivery and answers with its view as it is after it. */
async function change(projectId: string, code: string, work: (tx: Tx, c: { scope: ProjectScope; loaded: Awaited<ReturnType<typeof loadDelivery>>; ref: DeliveryRef }) => Promise<unknown>) {
  return transaction(async (tx) => {
    await work(tx, await forChange(tx, projectId, code));
    return toDeliveryView(await loadDelivery(tx, projectId, code));
  });
}

/** Where a delivery goes back to when no stage is named: the plan from a loop stage, else the stage before. */
function defaultBack(stage: DeliveryStage): DeliveryStage {
  if (stageIndex(stage) > stageIndex("plan")) return "plan";
  return stage === "plan" ? "requirements" : "scope";
}

/**
 * Deliveries: a piece of work asked for, followed stage by stage (scope, requirements, plan in waves, build,
 * local test, review, merge, production) and loop by loop, so whoever works on it sees where it is and what is
 * missing. The agent moves it along (CLI, MCP); a person does the same in the dashboard.
 */
export const deliveriesService = {
  async create(projectId: string, actor: Actor, raw: DeliveryInput) {
    const input = deliveryInputSchema.parse(raw);
    return transaction(async (tx) => {
      const scope = await loadScope(tx, projectId);
      const exists = async (c: string) => !!(await tx.delivery.findUnique({ where: { projectId_code: { projectId, code: c } } }));
      if (input.code && (await exists(input.code))) throw new LastroError("CONFLICT", `${input.code} already exists`);
      const code = input.code ?? (await newCode("DLV", exists));
      const position = await tx.delivery.count({ where: { projectId, closedAt: null } });
      const delivery = await tx.delivery.create({ data: { projectId, code, title: input.title, goal: input.goal ?? null, position } });
      await changeItems(tx, projectId, delivery, input.requirements, []);
      for (const a of input.answers) await tx.deliveryAnswer.create({ data: { deliveryId: delivery.id, question: a.question, answer: a.answer, actorType: actor.type, actorId: actor.id } });
      await recordEvent(tx, scope, { id: delivery.id, code, stage: delivery.stage, loop: 1 }, actor, { kind: "created", to: "scope" });
      return toDeliveryView(await loadDelivery(tx, projectId, code));
    });
  },

  /** The open deliveries first (in their order), then the closed ones, each as the board shows it. */
  async list(projectId: string, filter: { open?: boolean } = {}) {
    const rows = await db().delivery.findMany({
      where: { projectId, ...(filter.open ? { closedAt: null } : {}) },
      orderBy: [{ closedAt: { sort: "desc", nulls: "first" } }, { position: "asc" }, { createdAt: "asc" }],
      select: { code: true },
    });
    const views = [];
    for (const r of rows) views.push(toDeliveryView(await loadDelivery(db(), projectId, r.code)));
    return views.map(({ script: _s, production: _p, events, ...v }) => ({ ...v, lastEvent: events[0] ?? null }));
  },

  async get(projectId: string, code: string) {
    return toDeliveryView(await loadDelivery(db(), projectId, code));
  },

  /** Answers a scope question (again, to change it). */
  answer(projectId: string, actor: Actor, code: string, raw: DeliveryAnswerInput) {
    const input = deliveryAnswerSchema.parse(raw);
    return change(projectId, code, async (tx, { scope, ref }) => {
      const data = { answer: input.answer, actorType: actor.type, actorId: actor.id, answeredAt: new Date() };
      await tx.deliveryAnswer.upsert({ where: { deliveryId_question: { deliveryId: ref.id, question: input.question } }, create: { deliveryId: ref.id, question: input.question, ...data }, update: data });
      await recordEvent(tx, scope, ref, actor, { kind: "answer", data: { question: input.question } });
    });
  },

  items(projectId: string, actor: Actor, code: string, raw: DeliveryItemsInput) {
    const input = deliveryItemsSchema.parse(raw);
    return change(projectId, code, async (tx, { scope, ref }) => {
      await changeItems(tx, projectId, ref, input.add, input.remove);
      await recordEvent(tx, scope, ref, actor, { kind: "items", data: { added: input.add, removed: input.remove } });
    });
  },

  plan(projectId: string, actor: Actor, code: string, raw: DeliveryPlanInput) {
    const input = deliveryPlanSchema.parse(raw);
    return change(projectId, code, async (tx, { scope, ref }) => {
      await planWaves(tx, ref, input.waves);
      await recordEvent(tx, scope, ref, actor, { kind: "plan", data: { waves: input.waves } });
    });
  },

  /** Moves on when the stage is done; a rejected stage opens the next loop. */
  next(projectId: string, actor: Actor, code: string, raw: DeliveryNextInput = {}) {
    const input = deliveryNextSchema.parse(raw);
    return change(projectId, code, (tx, { scope, loaded }) => advance(tx, scope, loaded, actor, input));
  },

  /** Goes back to an earlier stage, with the reason; from the build on it opens the next loop. */
  back(projectId: string, actor: Actor, code: string, raw: DeliveryBackInput) {
    const input = deliveryBackSchema.parse(raw);
    return change(projectId, code, async (tx, { scope, ref }) => {
      const to = input.to ?? defaultBack(ref.stage);
      if (stageIndex(to) >= stageIndex(ref.stage)) throw new LastroError("INVALID_TRANSITION", `${code} is in ${ref.stage}: ${to} is not behind it`);
      if (opensLoop(ref.stage, to)) await openNextLoop(tx, scope, ref, actor, input.reason, new Map(), to);
      else await moveTo(tx, scope, ref, actor, to, input.reason);
    });
  },

  check(projectId: string, actor: Actor, code: string, raw: DeliveryCheckInput) {
    const input = deliveryCheckSchema.parse(raw);
    return change(projectId, code, (tx, { ref }) => recordCheck(tx, ref, actor, input));
  },

  checkAll(projectId: string, actor: Actor, code: string, raw: { via?: string; note?: string } = {}) {
    const input = deliveryCheckAllSchema.parse(raw);
    return change(projectId, code, (tx, { ref }) => recordAllPassed(tx, ref, actor, input.via ?? null, input.note ?? null));
  },

  /** The review's verdict on this loop: approved, or changes asked (moving on then opens the next loop). */
  verdict(projectId: string, actor: Actor, code: string, raw: DeliveryVerdictInput) {
    const input = deliveryVerdictSchema.parse(raw);
    return change(projectId, code, async (tx, { scope, ref }) => {
      if (ref.stage !== "review") throw new LastroError("INVALID_TRANSITION", `${code} is in ${ref.stage}: a verdict is given in review`);
      await recordEvent(tx, scope, ref, actor, { kind: "verdict", reason: input.note ?? null, commit: input.commit ?? null, data: { approved: input.approved } });
    });
  },

  /** What a critic (an agent with a clean context, a person) says of a stage: until it says ok, it holds the stage. */
  critique(projectId: string, actor: Actor, code: string, raw: DeliveryCritiqueInput) {
    const input = deliveryCritiqueSchema.parse(raw);
    return change(projectId, code, (tx, { scope, ref }) => recordCritique(tx, scope, ref, actor, input));
  },

  /** The pull request of this loop: its address, its head, whether it merges clean, its CI, how to roll it back. */
  pullRequest(projectId: string, actor: Actor, code: string, raw: DeliveryPullRequestInput) {
    return change(projectId, code, (tx, { scope, ref }) => recordPullRequest(tx, scope, ref, actor, raw));
  },

  /** A person's OK to merge the pull request at the head it names. */
  mergeOk(projectId: string, actor: Actor, code: string, raw: DeliveryMergeOkInput) {
    const input = deliveryMergeOkSchema.parse(raw);
    return change(projectId, code, (tx, { scope, loaded, ref }) => recordMergeOk(tx, scope, ref, actor, input.commit, pullRequestOf(loaded.events, ref.loop)));
  },

  /** The start or the end of the automated check in production. */
  production(projectId: string, actor: Actor, code: string, raw: DeliveryProductionInput) {
    return change(projectId, code, async (tx, { scope, ref }) => void (await recordProduction(tx, scope, ref, actor, raw)));
  },

  /** Puts the open deliveries in this order on the board. */
  async reorder(projectId: string, codes: string[]) {
    await transaction(async (tx) => {
      for (const [position, code] of codes.entries()) await tx.delivery.updateMany({ where: { projectId, code }, data: { position } });
    });
  },
};

export type DeliverySummary = Awaited<ReturnType<typeof deliveriesService.list>>[number];
