import { DELIVERY_STAGES, type DeliveryStage } from "@lastro/shared";
import { missingOf, progressOf, rejected, stageConditions, type Condition, type DeliveryState } from "./conditions";
import { latestVerdict, type LoadedDelivery } from "./load";
import { BUILT, EACH_LOOP, stageIndex } from "./stages";

/** The state the conditions read, from what was loaded. */
export function deliveryState({ delivery, checks, events, reviews }: LoadedDelivery): DeliveryState {
  return {
    stage: delivery.stage,
    loop: delivery.loop,
    answers: delivery.answers,
    items: delivery.items.map((i) => ({
      code: i.requirement.code,
      status: i.requirement.status,
      wave: i.wave,
      criteria: i.requirement.criteria,
      review: reviews.get(i.requirement.id) ?? null,
    })),
    checks: checks.map((c) => ({ stage: c.stage, requirement: c.requirement.code, criterion: c.criterion, passed: c.passed })),
    verdict: latestVerdict(events, delivery.loop),
  };
}

/** Each stage of the line: done, the current one, or still to come, with its progress. */
function stageLine(state: DeliveryState) {
  const current = stageIndex(state.stage);
  return DELIVERY_STAGES.filter((s) => s !== "done").map((stage) => {
    const conditions = stageConditions(state, stage);
    const at = stageIndex(stage);
    const position = state.stage === "done" || at < current ? "done" : at === current ? "current" : "upcoming";
    return { stage, position, loops: EACH_LOOP.includes(stage), progress: position === "done" ? { done: conditions.length, total: conditions.length } : progressOf(conditions) };
  });
}

/** The waves of the plan, each with how many of its requirements are built. */
function waves(state: DeliveryState) {
  const numbers = [...new Set(state.items.map((i) => i.wave).filter((w) => w > 0))].sort((a, b) => a - b);
  return numbers.map((wave) => {
    const items = state.items.filter((i) => i.wave === wave);
    return { wave, items: items.map((i) => i.code), built: items.filter((i) => (BUILT as readonly string[]).includes(i.status)).length, total: items.length };
  });
}

/** What is being done now: the stage, and while building, the wave and its requirements not built yet. */
function now(state: DeliveryState, planned: ReturnType<typeof waves>) {
  if (state.stage !== "build") return { stage: state.stage, wave: null, items: [] as string[] };
  const wave = planned.find((w) => w.built < w.total);
  const open = wave ? state.items.filter((i) => i.wave === wave.wave && !(BUILT as readonly string[]).includes(i.status)).map((i) => i.code) : [];
  return { stage: state.stage, wave: wave?.wave ?? null, items: open };
}

/** The test script of the delivery: each criterion as a step, what to do and what must show, with its check. */
function script({ delivery, checks }: LoadedDelivery) {
  return delivery.items.flatMap((i) =>
    i.requirement.criteria.map((c) => {
      const mine = checks.filter((k) => k.requirement.code === i.requirement.code && k.criterion === c.code);
      const at = (stage: DeliveryStage) => mine.find((k) => k.stage === stage) ?? null;
      const shape = (k: (typeof mine)[number] | null) => (k ? { passed: k.passed, note: k.note, via: k.via, actorType: k.actorType, at: k.checkedAt } : null);
      return { requirement: i.requirement.code, title: i.requirement.title, criterion: c.code, text: c.text, does: c.does, shows: c.shows, checks: c.checks, elsewhere: c.elsewhere, tests: c.tests.map((t) => t.testRef), local: shape(at("local_test")), production: shape(at("production")) };
    }),
  );
}

/** A delivery as the panel, the CLI and the agent read it: where it is, what is done, what is missing. */
export function toDeliveryView(loaded: LoadedDelivery) {
  const { delivery, events, reviews } = loaded;
  const state = deliveryState(loaded);
  const conditions: Condition[] = stageConditions(state, state.stage);
  const planned = waves(state);
  return {
    code: delivery.code,
    title: delivery.title,
    goal: delivery.goal,
    stage: delivery.stage,
    loop: delivery.loop,
    createdAt: delivery.createdAt,
    updatedAt: delivery.updatedAt,
    closedAt: delivery.closedAt,
    loopStartedAt: loaded.loopStart,
    answers: delivery.answers.map((a) => ({ question: a.question, answer: a.answer, actorType: a.actorType, at: a.answeredAt })),
    items: delivery.items.map((i) => ({ code: i.requirement.code, title: i.requirement.title, type: i.requirement.type, status: i.requirement.status, built: (BUILT as readonly string[]).includes(i.requirement.status), revision: i.requirement.revision, wave: i.wave, loop: i.loop, review: reviews.get(i.requirement.id) ?? null })),
    stages: stageLine(state),
    now: now(state, planned),
    conditions,
    missing: missingOf(conditions),
    /** Every condition of the stage is met: it can move on. */
    ready: conditions.every((c) => c.done),
    /** A check failed or changes were asked: moving on opens the next loop. */
    rejected: rejected(conditions),
    waves: planned,
    script: script(loaded),
    verdict: latestVerdict(events, delivery.loop),
    events: events.map((e) => ({ kind: e.kind, loop: e.loop, from: e.fromStage, to: e.toStage, reason: e.reason, commit: e.commit, reference: e.reference, data: e.data, actorType: e.actorType, at: e.createdAt })),
  };
}

export type DeliveryView = ReturnType<typeof toDeliveryView>;
