import { deliveriesService, type VerifiedToken } from "@lastro/core";
import type { z } from "zod";
import type { DELIVERY_TOOLS } from "./delivery-catalog";

type Name = keyof typeof DELIVERY_TOOLS;
type Args<K extends Name> = z.output<(typeof DELIVERY_TOOLS)[K]["input"]>;
type Scope = { token: VerifiedToken; projectId: string };

/** Splits the delivery code off a tool's arguments. */
const split = <T extends { delivery: string }>({ delivery, ...rest }: T) => [delivery, rest] as const;

export const DELIVERY_HANDLERS: { [K in Name]: (args: Args<K>, scope: Scope) => Promise<unknown> } = {
  lastro_deliveries: async (a, s) => deliveriesService.list(s.projectId, { open: a.open }),
  lastro_delivery: async (a, s) => deliveriesService.get(s.projectId, a.delivery),
  lastro_delivery_create: async (a, s) => deliveriesService.create(s.projectId, s.token.actor, a),
  lastro_delivery_answer: async (a, s) => deliveriesService.answer(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_items: async (a, s) => deliveriesService.items(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_plan: async (a, s) => deliveriesService.plan(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_next: async (a, s) => deliveriesService.next(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_back: async (a, s) => deliveriesService.back(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_check: async (a, s) => deliveriesService.check(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_critique: async (a, s) => deliveriesService.critique(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_pull_request: async (a, s) => deliveriesService.pullRequest(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_production: async (a, s) => deliveriesService.production(s.projectId, s.token.actor, ...split(a)),
  lastro_delivery_verdict: async (a, s) => deliveriesService.verdict(s.projectId, s.token.actor, ...split(a)),
};
