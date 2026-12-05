import { z } from "zod";
import { codeSchema, criterionCodeSchema } from "../codes";
import { DELIVERY_STAGES, SCOPE_QUESTIONS } from "../enums";

const requirementCode = codeSchema("REQ");
const text = (max: number) => z.string().trim().min(1).max(max);

/** One answer to a fixed scope question. */
export const deliveryAnswerSchema = z.object({ question: z.enum(SCOPE_QUESTIONS), answer: text(4000) });
export type DeliveryAnswerInput = z.input<typeof deliveryAnswerSchema>;

/** A new delivery: what is asked, why, and (when already known) its requirements and scope answers. */
export const deliveryInputSchema = z.object({
  code: codeSchema("DLV").optional(),
  title: text(200),
  goal: text(4000).optional(),
  requirements: z.array(requirementCode).default([]),
  answers: z.array(deliveryAnswerSchema).default([]),
});
export type DeliveryInput = z.input<typeof deliveryInputSchema>;

/** Requirements added to a delivery, or taken out of it. */
export const deliveryItemsSchema = z.object({ add: z.array(requirementCode).default([]), remove: z.array(requirementCode).default([]) });
export type DeliveryItemsInput = z.input<typeof deliveryItemsSchema>;

/** The plan of a loop: the requirements of each wave, in order; wave 2 starts when wave 1 is done. */
export const deliveryPlanSchema = z.object({ waves: z.array(z.array(requirementCode).min(1)).min(1) });
export type DeliveryPlanInput = z.input<typeof deliveryPlanSchema>;

/** One step of the test script walked through, or checked live in production: passed or failed, with a note. */
export const deliveryCheckSchema = z.object({
  requirement: requirementCode,
  criterion: criterionCodeSchema,
  passed: z.boolean(),
  note: text(2000).optional(),
  /** How it was checked: by hand (default), or the automated test that checked it. */
  via: text(500).optional(),
});
export type DeliveryCheckInput = z.input<typeof deliveryCheckSchema>;

/** Every step of the script at once: all passed (a smoke test, a person who walked it all). */
export const deliveryCheckAllSchema = z.object({ via: text(500).optional(), note: text(2000).optional() });

/** The review of a loop: approved, or changes asked (which opens the next loop). */
export const deliveryVerdictSchema = z.object({ approved: z.boolean(), note: text(4000).optional(), commit: z.string().trim().max(80).optional() });
export type DeliveryVerdictInput = z.input<typeof deliveryVerdictSchema>;

/** Moving on: at the merge, where it was merged (commit, pull request). */
export const deliveryNextSchema = z.object({ commit: z.string().trim().max(80).optional(), reference: text(500).optional() });
export type DeliveryNextInput = z.input<typeof deliveryNextSchema>;

/** Going back, with the reason: from the plan on, it opens the next loop. */
export const deliveryBackSchema = z.object({ reason: text(2000), to: z.enum(DELIVERY_STAGES).optional() });
export type DeliveryBackInput = z.input<typeof deliveryBackSchema>;
