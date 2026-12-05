import type { DeliveryStage } from "@lastro/shared";
import type { LoadedDelivery } from "./load";
import { openUrl } from "./open-link";
import { BUILT } from "./stages";

/** How far a criterion is, by its tests: every one passing, some still red or not run, or none yet. */
export type CriterionState = "done" | "working" | "open";

function criterionState(built: boolean, refs: string[], tests: LoadedDelivery["tests"]): CriterionState {
  if (built) return "done";
  if (refs.length === 0) return "open";
  return refs.every((r) => tests.get(r)?.status === "passed") ? "done" : "working";
}

/** How long a step's tests took the last time they ran; null when none of them ran. */
function durationOf(refs: string[], tests: LoadedDelivery["tests"]): number | null {
  const known = refs.map((r) => tests.get(r)?.durationMs).filter((d): d is number => typeof d === "number");
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
}

/**
 * The test script of the delivery: each criterion as a step, what to do and what must show, with its checks,
 * how far it is by its tests, how long they take, and where it opens in the app.
 */
export function deliveryScript({ delivery, checks, tests, app }: LoadedDelivery) {
  return delivery.items.flatMap((i) => {
    const built = (BUILT as readonly string[]).includes(i.requirement.status);
    const open = openUrl(app.localUrl, i.requirement.where);
    return i.requirement.criteria.map((c) => {
      const mine = checks.filter((k) => k.requirement.code === i.requirement.code && k.criterion === c.code);
      const at = (stage: DeliveryStage) => mine.find((k) => k.stage === stage) ?? null;
      const shape = (k: (typeof mine)[number] | null) => (k ? { passed: k.passed, note: k.note, via: k.via, actorType: k.actorType, at: k.checkedAt } : null);
      const refs = c.tests.map((t) => t.testRef);
      return {
        requirement: i.requirement.code, title: i.requirement.title, criterion: c.code, text: c.text, does: c.does, shows: c.shows, checks: c.checks, elsewhere: c.elsewhere,
        tests: refs, state: criterionState(built, refs, tests), durationMs: durationOf(refs, tests), open,
        local: shape(at("local_test")), production: shape(at("production")),
      };
    });
  });
}

export type ScriptStep = ReturnType<typeof deliveryScript>[number];
