import { DELIVERY_STAGES, type DeliveryStage } from "@lastro/shared";

/** Done once, at the start: what is asked, and its requirements with their criteria. */
export const ONCE: DeliveryStage[] = ["scope", "requirements"];
/** Done again on each loop, from the plan to production. */
export const EACH_LOOP: DeliveryStage[] = ["plan", "build", "local_test", "review", "merge", "production"];

export const stageIndex = (stage: DeliveryStage) => DELIVERY_STAGES.indexOf(stage);

/** The stage after this one; done stays done. */
export function nextStage(stage: DeliveryStage): DeliveryStage {
  return DELIVERY_STAGES[Math.min(stageIndex(stage) + 1, DELIVERY_STAGES.length - 1)] as DeliveryStage;
}

/** Going back to this stage from that one starts the next loop: work already looped over is done again. */
export const opensLoop = (from: DeliveryStage, to: DeliveryStage) => stageIndex(from) >= stageIndex("build") && stageIndex(to) < stageIndex(from);

/** Requirement statuses that count as built: proven by their tests (and beyond). */
export const BUILT = ["verified", "previewed", "delivered", "accepted"] as const;
/** Requirement statuses that count as approved: its spec and criteria agreed on. */
export const APPROVED = ["approved", "building", "verified", "previewed", "delivered", "accepted", "reopened"] as const;
