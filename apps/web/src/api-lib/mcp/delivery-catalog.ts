import { CRITIQUE_VERDICTS, DELIVERY_STAGES, deliveryAnswerSchema, deliveryBackSchema, deliveryCheckSchema, deliveryInputSchema, deliveryItemsSchema, deliveryNextSchema, deliveryPlanSchema, deliveryPullRequestSchema, deliveryVerdictSchema } from "@lastro/shared";
import { z } from "zod";

const delivery = z.string().describe("Delivery code, like DLV-K7Q2M");

/** The production check as one object (start or end): the service reads it as the two shapes it is. */
const productionInput = z.object({
  delivery,
  action: z.enum(["start", "end"]),
  url: z.string().url().optional().describe("Where it runs; the project's production address when not given"),
  account: z.string().optional().describe("The test account it signs in with (its name, never its password)"),
  commit: z.string().optional().describe("The commit live in production"),
  auto: z.array(z.object({ requirement: z.string(), criterion: z.string() })).optional().describe("The steps it runs; every step with a test when not given"),
});

/** The delivery tools: the agent keeps the delivery where the work is, so the dev follows it on the panel. */
export const DELIVERY_TOOLS = {
  lastro_deliveries: { description: "The deliveries of the project, open ones first: stage, loop, the wave being built, what the stage still misses.", input: z.object({ open: z.boolean().optional() }) },
  lastro_delivery: { description: "One delivery: its stages (done, current, to come, with progress), what is being done now, what is missing, the waves, the test script with its checks, the history.", input: z.object({ delivery }) },
  lastro_delivery_create: { description: "Start a delivery for a piece of work asked for: title, the goal in the requester's words, its requirements when known, and the scope answers (problem, scope, rules, trust, size) when known.", input: deliveryInputSchema },
  lastro_delivery_answer: { description: "Answer one of the five scope questions: problem (the problem and its value), scope (in and out), rules (business rules and edge cases), trust (who may do what, what data crosses which boundary), size (how big, what can wait).", input: deliveryAnswerSchema.extend({ delivery }) },
  lastro_delivery_items: { description: "Add requirements to a delivery or take them out.", input: deliveryItemsSchema.extend({ delivery }) },
  lastro_delivery_plan: { description: "Plan the loop in waves: the requirements of wave 1, then wave 2 (what depends on wave 1), and so on.", input: deliveryPlanSchema.extend({ delivery }) },
  lastro_delivery_next: { description: "Move the delivery on when its stage is done; the answer says what is missing otherwise. After a rejection (a check failed, changes asked) it opens the next loop. At the merge give commit and reference: it delivers the requirements and locks them.", input: deliveryNextSchema.extend({ delivery }) },
  lastro_delivery_back: { description: "Go back to an earlier stage, with the reason; from the build on it opens the next loop.", input: deliveryBackSchema.extend({ delivery }) },
  lastro_delivery_check: { description: "Record one step of the test script (local test or production): the criterion passed or failed, with a note, and via the automated test when one checked it.", input: deliveryCheckSchema.extend({ delivery }) },
  lastro_delivery_critique: { description: "What a critic (an agent with a clean context that read the stage, or a person) says of a stage: running while it reads, ok, or changes with what to change. Until it says ok, it holds the stage.", input: z.object({ delivery, critic: z.string().describe("Who critiques, like scope-critic"), verdict: z.enum(CRITIQUE_VERDICTS), note: z.string().optional(), stage: z.enum(DELIVERY_STAGES).optional().describe("The stage it read; the current one when not given") }) },
  lastro_delivery_pull_request: { description: "The pull request of this loop: its address and number, its head SHA, its base, whether it merges clean, its CI, and how to roll it back. Send it again when any of it changes. With a pull request the merge needs it at the commit reviewed, clean, CI not red or running, and a person's OK for that head (given in the dashboard).", input: deliveryPullRequestSchema.extend({ delivery }) },
  lastro_delivery_production: { description: "The automated check in production: start it (where, the test account, the commit, the steps it runs) and end it. Each step's result is recorded with lastro_delivery_check, via the test that ran it.", input: productionInput },
  lastro_delivery_verdict: { description: "The review's verdict on this loop (after lastro verify --review DLV-…): approved, or changes asked with what to change.", input: deliveryVerdictSchema.extend({ delivery }) },
} as const;
