import type { Actor, CritiqueVerdict, DeliveryCritiqueInput, DeliveryStage } from "@lastro/shared";
import type { Tx } from "../db";
import { LastroError } from "../errors";
import type { ProjectScope } from "../scope/project-scope";
import { recordEvent, type DeliveryRef } from "./events";
import type { LoadedDelivery } from "./load";

/** What a critic says of a stage of this loop: its latest verdict, and whether it sent the work back before. */
export interface Critique {
  stage: DeliveryStage;
  critic: string;
  verdict: CritiqueVerdict;
  note: string | null;
  /** It asked for changes earlier in this loop, then read again. */
  returned: boolean;
  actorType: string;
  at: Date;
}

/** Records a critic's verdict on a stage: the current one unless named, never a stage the delivery is past. */
export async function recordCritique(tx: Tx, scope: ProjectScope, ref: DeliveryRef, actor: Actor, input: DeliveryCritiqueInput & { verdict: CritiqueVerdict }) {
  if (ref.stage === "done") throw new LastroError("INVALID_TRANSITION", `${ref.code} is done`);
  const stage = input.stage ?? ref.stage;
  await recordEvent(tx, scope, ref, actor, { kind: "critique", reason: input.note ?? null, data: { critic: input.critic, verdict: input.verdict, stage } });
}

interface CritiqueData {
  critic?: string;
  verdict?: CritiqueVerdict;
  stage?: DeliveryStage;
}

/** The critics of this loop, each stage and critic once, with its latest verdict (events come newest first). */
export function critiquesOf(events: LoadedDelivery["events"], loop: number): Critique[] {
  const out = new Map<string, Critique>();
  for (const e of events) {
    if (e.kind !== "critique" || e.loop !== loop) continue;
    const d = e.data as CritiqueData;
    if (!d.critic || !d.verdict || !d.stage) continue;
    const key = `${d.stage}\u0000${d.critic}`;
    const latest = out.get(key);
    if (latest) {
      if (d.verdict === "changes") latest.returned = true;
      continue;
    }
    out.set(key, { stage: d.stage, critic: d.critic, verdict: d.verdict, note: e.reason, returned: false, actorType: e.actorType, at: e.createdAt });
  }
  return [...out.values()].reverse();
}
