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

const sha = z.string().trim().regex(/^[0-9a-f]{7,64}$/i, "a commit SHA");
const step = z.object({ requirement: requirementCode, criterion: criterionCodeSchema });

/** What a critic (an agent with a clean context, a person) said of a stage: still reading, ok, or changes asked. */
export const CRITIQUE_VERDICTS = ["running", "ok", "changes"] as const;
export type CritiqueVerdict = (typeof CRITIQUE_VERDICTS)[number];
export const deliveryCritiqueSchema = z.object({
  critic: text(80),
  verdict: z.enum(CRITIQUE_VERDICTS),
  note: text(500).optional(),
  /** The stage it is about: the delivery's current one when not said. */
  stage: z.enum(DELIVERY_STAGES).optional(),
});
export type DeliveryCritiqueInput = z.input<typeof deliveryCritiqueSchema>;

/** The pull request of the loop: where it is, its head SHA, whether it merges clean, its CI, and how to roll it back. */
export const PR_MERGEABLE = ["clean", "conflict", "unknown"] as const;
export const PR_CI = ["passed", "failed", "pending", "none"] as const;
export const deliveryPullRequestSchema = z.object({
  url: z.string().trim().url().max(500),
  number: z.number().int().positive().optional(),
  head: sha,
  base: z.string().trim().min(1).max(200).optional(),
  mergeable: z.enum(PR_MERGEABLE).default("unknown"),
  ci: z.enum(PR_CI).default("none"),
  rollback: text(4000).optional(),
});
export type DeliveryPullRequestInput = z.input<typeof deliveryPullRequestSchema>;

/** A person's OK to merge, for one SHA: a new SHA needs a new OK. */
export const deliveryMergeOkSchema = z.object({ commit: sha });
export type DeliveryMergeOkInput = z.input<typeof deliveryMergeOkSchema>;

/**
 * The automated check in production: it starts (where, with which test account, at which commit, and the steps
 * it runs; by default every step a screen shows that has a test) and ends. Each step's result comes as a check.
 */
export const deliveryProductionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    url: z.string().trim().url().max(500).optional(),
    account: text(120).optional(),
    commit: sha.optional(),
    auto: z.array(step).max(500).optional(),
  }),
  z.object({ action: z.literal("end") }),
]);
export type DeliveryProductionInput = z.input<typeof deliveryProductionSchema>;

