import { deliveriesService } from "@lastro/core";
import { deliveryAnswerSchema, deliveryBackSchema, deliveryCheckSchema, deliveryInputSchema, deliveryItemsSchema, deliveryMergeOkSchema, deliveryNextSchema, deliveryPlanSchema, deliveryVerdictSchema } from "@lastro/shared";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireProject } from "./context.server";

const keySchema = z.object({ key: z.string() });
const codeSchema = keySchema.extend({ code: z.string() });

/** The deliveries of the project as the board shows them: the open ones first, in their order. */
export const listDeliveries = createServerFn({ method: "GET" })
  .validator((d: unknown) => keySchema.parse(d))
  .handler(async ({ data }) => deliveriesService.list((await requireProject(data.key)).project.id));

/** One delivery: its stages, what it misses now, its waves, its test script and what happened. */
export const getDelivery = createServerFn({ method: "GET" })
  .validator((d: unknown) => codeSchema.parse(d))
  .handler(async ({ data }) => deliveriesService.get((await requireProject(data.key)).project.id, data.code));

export const createDelivery = createServerFn({ method: "POST" })
  .validator((d: unknown) => keySchema.extend({ input: deliveryInputSchema }).parse(d))
  .handler(async ({ data }) => {
    const { project, actor } = await requireProject(data.key);
    const view = await deliveriesService.create(project.id, actor, data.input);
    return { code: view.code };
  });

/**
 * What a person does on a delivery from the panel: the same the agent does from the CLI, audited with who did it,
 * and the OK to merge, which only a person gives.
 */
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("next"), input: deliveryNextSchema }),
  z.object({ action: z.literal("back"), input: deliveryBackSchema }),
  z.object({ action: z.literal("check"), input: deliveryCheckSchema }),
  z.object({ action: z.literal("verdict"), input: deliveryVerdictSchema }),
  z.object({ action: z.literal("answer"), input: deliveryAnswerSchema }),
  z.object({ action: z.literal("items"), input: deliveryItemsSchema }),
  z.object({ action: z.literal("plan"), input: deliveryPlanSchema }),
  z.object({ action: z.literal("merge_ok"), input: deliveryMergeOkSchema }),
]);

export type DeliveryAction = z.infer<typeof actionSchema>;

export const deliveryAction = createServerFn({ method: "POST" })
  .validator((d: unknown) => codeSchema.and(actionSchema).parse(d))
  .handler(async ({ data }) => {
    const { project, actor } = await requireProject(data.key);
    const id = project.id;
    switch (data.action) {
      case "next": await deliveriesService.next(id, actor, data.code, data.input); break;
      case "back": await deliveriesService.back(id, actor, data.code, data.input); break;
      case "check": await deliveriesService.check(id, actor, data.code, data.input); break;
      case "verdict": await deliveriesService.verdict(id, actor, data.code, data.input); break;
      case "answer": await deliveriesService.answer(id, actor, data.code, data.input); break;
      case "items": await deliveriesService.items(id, actor, data.code, data.input); break;
      case "plan": await deliveriesService.plan(id, actor, data.code, data.input); break;
      case "merge_ok": await deliveriesService.mergeOk(id, actor, data.code, data.input); break;
    }
    return { ok: true };
  });

/** Puts the open deliveries in this order on the board. */
export const reorderDeliveries = createServerFn({ method: "POST" })
  .validator((d: unknown) => keySchema.extend({ codes: z.array(z.string()).min(1) }).parse(d))
  .handler(async ({ data }) => {
    await deliveriesService.reorder((await requireProject(data.key)).project.id, data.codes);
    return { ok: true };
  });
