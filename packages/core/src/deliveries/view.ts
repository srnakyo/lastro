import { DELIVERY_STAGES } from "@lastro/shared";
import { missingOf, progressOf, rejected, stageConditions, type Condition, type DeliveryState } from "./conditions";
import { critiquesOf } from "./critiques";
import { latestVerdict, type LoadedDelivery } from "./load";
import { mergeCommands, mergeState, rollbackOf } from "./merge-view";
import { productionView } from "./production-view";
import { overallProgress } from "./progress";
import { deliveryScript } from "./script";
import { BUILT, EACH_LOOP, stageIndex } from "./stages";

/** The state the conditions read, from what was loaded. */
export function deliveryState(loaded: LoadedDelivery): DeliveryState {
  const { delivery, checks, events, reviews } = loaded;
  const verdict = latestVerdict(events, delivery.loop);
  const merge = mergeState(loaded, verdict?.commit ?? null);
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
    verdict,
    critiques: critiquesOf(events, delivery.loop),
    merge: { pullRequest: merge.pullRequest, reviewed: merge.reviewed, headReviewed: merge.headReviewed, ok: !!merge.ok },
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

/** The waves of the plan, each with how many of its requirements are built and the wave it waits for. */
function waves(state: DeliveryState) {
  const numbers = [...new Set(state.items.map((i) => i.wave).filter((w) => w > 0))].sort((a, b) => a - b);
  return numbers.map((wave, index) => {
    const items = state.items.filter((i) => i.wave === wave);
    return { wave, after: index > 0 ? (numbers[index - 1] as number) : null, items: items.map((i) => i.code), built: items.filter((i) => (BUILT as readonly string[]).includes(i.status)).length, total: items.length };
  });
}

/** What is being done now: the stage, and while building, the wave and its requirements not built yet. */
function now(state: DeliveryState, planned: ReturnType<typeof waves>) {
  if (state.stage !== "build") return { stage: state.stage, wave: null, items: [] as string[] };
  const wave = planned.find((w) => w.built < w.total);
  const open = wave ? state.items.filter((i) => i.wave === wave.wave && !(BUILT as readonly string[]).includes(i.status)).map((i) => i.code) : [];
  return { stage: state.stage, wave: wave?.wave ?? null, items: open };
}

/** A delivery as the panel, the CLI and the agent read it: where it is, what is done, what is missing. */
export function toDeliveryView(loaded: LoadedDelivery) {
  const { delivery, events, reviews } = loaded;
  const state = deliveryState(loaded);
  const conditions: Condition[] = stageConditions(state, state.stage);
  const planned = waves(state);
  const stages = stageLine(state);
  const script = deliveryScript(loaded);
  const merge = mergeState(loaded, latestVerdict(events, delivery.loop)?.commit ?? null);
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
    stages,
    /** How far the whole delivery is, all stages together. */
    progress: overallProgress(stages),
    now: now(state, planned),
    conditions,
    missing: missingOf(conditions),
    /** Every condition of the stage is met: it can move on. */
    ready: conditions.every((c) => c.done),
    /** A check failed or changes were asked: moving on opens the next loop. */
    rejected: rejected(conditions),
    waves: planned,
    script,
    verdict: latestVerdict(events, delivery.loop),
    critiques: critiquesOf(events, delivery.loop),
    merge: { ...merge, ready: delivery.stage === "merge" && conditions.every((c) => c.done), conditions: stageConditions(state, "merge"), commands: mergeCommands(delivery.code, merge), rollback: rollbackOf(loaded, merge) },
    production: productionView(loaded, script),
    app: loaded.app,
    events: events.map((e) => ({ kind: e.kind, loop: e.loop, from: e.fromStage, to: e.toStage, reason: e.reason, commit: e.commit, reference: e.reference, data: e.data, actorType: e.actorType, at: e.createdAt })),
  };
}

export type DeliveryView = ReturnType<typeof toDeliveryView>;
