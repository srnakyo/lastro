import type { Actor, DeliveryNextInput } from "@lastro/shared";
import type { Tx } from "../db";
import { LastroError } from "../errors";
import type { ProjectScope } from "../scope/project-scope";
import { missingOf, rejected, stageConditions, type Condition } from "./conditions";
import { moveTo, recordEvent, type DeliveryRef } from "./events";
import type { LoadedDelivery } from "./load";
import { openNextLoop, type Sendback } from "./loop";
import { deliverRequirements } from "./merge";
import { nextStage } from "./stages";
import { deliveryState } from "./view";

/** A condition as one line, for an error or the CLI. */
export const conditionText = (c: Condition) => `${c.key}${c.detail ? ` ${c.detail}` : ""}`;

/** The requirements a rejection is about, each with why: the failed checks, a failed review run, or changes asked (all). */
function sendbackOf(conditions: Condition[], items: string[], note: string | null): Sendback {
  const out: Sendback = new Map();
  for (const c of conditions.filter((x) => x.failed)) {
    if (c.key === "review.verdict") for (const code of items) out.set(code, `review asked for changes${note ? `: ${note}` : ""}`);
    else if (c.detail) out.set(c.detail.split(" ")[0] as string, `${c.key.replace(".", " ")} failed: ${c.detail}`);
  }
  return out;
}

/**
 * Moves a delivery on from its stage when every condition is met. A stage that ended in a rejection (a check
 * failed, the review asked for changes) opens the next loop instead, from the plan. The merge delivers the
 * requirements (and locks them); production closes the delivery.
 */
export async function advance(tx: Tx, scope: ProjectScope, loaded: LoadedDelivery, actor: Actor, input: DeliveryNextInput) {
  const { delivery } = loaded;
  const ref: DeliveryRef = { id: delivery.id, code: delivery.code, stage: delivery.stage, loop: delivery.loop };
  if (ref.stage === "done") throw new LastroError("INVALID_TRANSITION", `${ref.code} is done`);
  const state = deliveryState(loaded);
  const conditions = stageConditions(state, ref.stage);
  if (rejected(conditions)) {
    const sendback = sendbackOf(conditions, state.items.map((i) => i.code), state.verdict ? (loaded.events.find((e) => e.kind === "verdict" && e.loop === ref.loop)?.reason ?? null) : null);
    const reason = `${ref.stage} rejected: ${conditions.filter((c) => c.failed).map(conditionText).join(", ")}`;
    await openNextLoop(tx, scope, ref, actor, reason, sendback);
    return { loopOpened: true };
  }
  const missing = missingOf(conditions);
  if (missing.length) throw new LastroError("BLOCKED", `${ref.code} cannot leave ${ref.stage} yet`, missing.map(conditionText));
  if (ref.stage === "merge") {
    const where = input.reference ?? input.commit ?? null;
    await deliverRequirements(tx, scope, ref, actor, state.items.map((i) => i.code), where);
    await recordEvent(tx, scope, ref, actor, { kind: "merged", commit: input.commit ?? null, reference: input.reference ?? null });
  }
  await moveTo(tx, scope, ref, actor, nextStage(ref.stage), null, { commit: input.commit ?? null, reference: input.reference ?? null });
  return { loopOpened: false };
}
