import { deliveryProductionSchema, type Actor, type DeliveryProductionInput } from "@lastro/shared";
import type { Tx } from "../db";
import { LastroError } from "../errors";
import type { ProjectScope } from "../scope/project-scope";
import { recordEvent, type DeliveryRef } from "./events";
import type { LoadedDelivery } from "./load";

type Step = { requirement: string; criterion: string };

/** The automated check in production of this loop: where it runs, as whom, at which commit, which steps. */
export interface ProductionRun {
  url: string | null;
  account: string | null;
  commit: string | null;
  /** The steps it runs; null: every step with a test. */
  auto: Step[] | null;
  startedAt: Date;
  endedAt: Date | null;
}

/** Records the start or the end of the automated check in production. */
export async function recordProduction(tx: Tx, scope: ProjectScope, ref: DeliveryRef, actor: Actor, raw: DeliveryProductionInput) {
  if (ref.stage !== "production") throw new LastroError("INVALID_TRANSITION", `${ref.code} is in ${ref.stage}: the check in production runs in production`);
  const input = deliveryProductionSchema.parse(raw);
  if (input.action === "end") return recordEvent(tx, scope, ref, actor, { kind: "production", data: { action: "end" } });
  const { action, commit, ...rest } = input;
  await recordEvent(tx, scope, ref, actor, { kind: "production", commit: commit ?? null, data: { action, url: rest.url ?? null, account: rest.account ?? null, auto: rest.auto ?? null } });
}

interface ProductionData {
  action?: "start" | "end";
  url?: string | null;
  account?: string | null;
  auto?: Step[] | null;
}

/** The latest automated check in production of this loop: its start, and its end when it came after. */
export function productionRunOf(events: LoadedDelivery["events"], loop: number): ProductionRun | null {
  const mine = events.filter((e) => e.kind === "production" && e.loop === loop);
  const startAt = mine.findIndex((e) => (e.data as ProductionData).action === "start");
  if (startAt < 0) return null;
  const start = mine[startAt] as (typeof mine)[number];
  const d = start.data as ProductionData;
  const end = mine.slice(0, startAt).find((e) => (e.data as ProductionData).action === "end");
  return { url: d.url ?? null, account: d.account ?? null, commit: start.commit, auto: d.auto ?? null, startedAt: start.createdAt, endedAt: end?.createdAt ?? null };
}
