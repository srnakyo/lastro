import { SCOPE_QUESTIONS, type DeliveryStage } from "@lastro/shared";
import { APPROVED, BUILT } from "./stages";

/** What a delivery is made of, as its conditions read it. */
export interface DeliveryState {
  stage: DeliveryStage;
  loop: number;
  answers: { question: string }[];
  items: {
    code: string;
    status: string;
    wave: number;
    criteria: { code: string; shows: string | null; checks: string | null }[];
    /** The latest review run of this loop for the requirement: whether every stage of it passed. */
    review: { passed: boolean } | null;
  }[];
  /** The checks of this loop. */
  checks: { stage: DeliveryStage; requirement: string; criterion: string; passed: boolean }[];
  /** The review verdict of this loop, the latest. */
  verdict: { approved: boolean } | null;
  /** The critics of this loop: each one's latest verdict on a stage. */
  critiques: { stage: DeliveryStage; critic: string; verdict: string }[];
  /** The merge of this loop: its pull request when one was recorded, the commit reviewed and the person's OK. */
  merge: { pullRequest: { head: string; mergeable: string; ci: string } | null; reviewed: string | null; headReviewed: boolean; ok: boolean };
}

/** One thing a stage needs. `detail` names what it is about (a requirement, a criterion). */
export interface Condition {
  key: string;
  detail?: string;
  done: boolean;
  /** Checked and failed: it sends the work back, to the next loop. */
  failed?: boolean;
}

const builtStatus = (status: string) => (BUILT as readonly string[]).includes(status);
const approvedStatus = (status: string) => (APPROVED as readonly string[]).includes(status);

/** The checks of a stage, one per criterion of every requirement: passed, failed or still to do. */
function checkConditions(state: DeliveryState, stage: "local_test" | "production"): Condition[] {
  return state.items.flatMap((item) =>
    item.criteria.map((c) => {
      const check = state.checks.find((k) => k.stage === stage && k.requirement === item.code && k.criterion === c.code);
      return { key: `${stage}.check`, detail: `${item.code} ${c.code}`, done: check?.passed === true, ...(check && !check.passed ? { failed: true } : {}) };
    }),
  );
}

/**
 * With a pull request, the merge also needs it at the commit reviewed, merging clean, its CI not red or running,
 * and a person's OK for that head. Without one (a merge done by hand) the stage asks what it always asked.
 */
function pullRequestConditions(state: DeliveryState): Condition[] {
  const pr = state.merge.pullRequest;
  if (!pr) return [];
  return [
    { key: "merge.head", detail: pr.head.slice(0, 7), done: state.merge.headReviewed },
    { key: "merge.conflict", done: pr.mergeable === "clean" },
    { key: "merge.ci", detail: pr.ci, done: pr.ci === "passed" || pr.ci === "none" },
    { key: "merge.ok", done: state.merge.ok },
  ];
}

/** A critic who read the stage holds it until it says ok. */
const criticConditions = (state: DeliveryState, stage: DeliveryStage): Condition[] =>
  state.critiques.filter((c) => c.stage === stage).map((c) => ({ key: "critic", detail: c.critic, done: c.verdict === "ok" }));

/** What each stage needs before the delivery moves on from it: its own conditions, then its critics. */
export function stageConditions(state: DeliveryState, stage: DeliveryStage): Condition[] {
  return [...ownConditions(state, stage), ...criticConditions(state, stage)];
}

function ownConditions(state: DeliveryState, stage: DeliveryStage): Condition[] {
  switch (stage) {
    case "scope":
      return SCOPE_QUESTIONS.map((q) => ({ key: `scope.${q}`, done: state.answers.some((a) => a.question === q) }));
    case "requirements":
      return [
        { key: "requirements.some", done: state.items.length > 0 },
        ...state.items.flatMap((item) => [
          ...item.criteria.filter((c) => !c.shows || !c.checks).map((c) => ({ key: "requirements.script", detail: `${item.code} ${c.code}`, done: false })),
          { key: "requirements.approved", detail: item.code, done: approvedStatus(item.status) },
        ]),
      ];
    case "plan":
      return state.items.map((item) => ({ key: "plan.wave", detail: item.code, done: item.wave > 0 }));
    case "build":
      return state.items.map((item) => ({ key: "build.verified", detail: item.code, done: builtStatus(item.status) }));
    case "local_test":
      return checkConditions(state, "local_test");
    case "review":
      return [
        ...state.items.map((item) => ({ key: "review.run", detail: item.code, done: item.review?.passed === true, ...(item.review && !item.review.passed ? { failed: true } : {}) })),
        { key: "review.verdict", done: state.verdict?.approved === true, ...(state.verdict && !state.verdict.approved ? { failed: true } : {}) },
      ];
    case "merge":
      return [
        ...state.items.map((item) => ({ key: "merge.built", detail: item.code, done: builtStatus(item.status) })),
        { key: "merge.reviewed", done: state.verdict?.approved === true },
        ...pullRequestConditions(state),
      ];
    case "production":
      return checkConditions(state, "production");
    case "done":
      return [];
  }
}

/** Done and total of a set of conditions, for a progress bar. */
export function progressOf(conditions: Condition[]) {
  return { done: conditions.filter((c) => c.done).length, total: conditions.length };
}

/** What the stage still misses: the conditions not done. */
export const missingOf = (conditions: Condition[]) => conditions.filter((c) => !c.done);

/** Whether a stage ended in a rejection (a failed check, changes asked): moving on from it opens the next loop. */
export const rejected = (conditions: Condition[]) => conditions.some((c) => c.failed);
