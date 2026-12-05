import { DOCUMENT_IDS } from "@lastro/docs";
import { REQUIREMENT_STATUSES } from "@lastro/shared";
import { z } from "zod";

/**
 * The bodies the REST API reads that are its own (the domain's are in @lastro/shared): the routes parse with
 * them and the OpenAPI document describes them, so the two cannot drift apart.
 */

export const loginStartSchema = z.object({ host: z.string().max(200).default("").describe("The machine's name, shown to the person who authorizes it") });
export const loginCollectSchema = z.object({ secret: z.string().min(1).max(200).describe("The secret the start answered") });

export const touchesSchema = z.object({ files: z.array(z.string()).max(500), branch: z.string().nullable().default(null), requirement: z.string().nullable().default(null).describe("The requirement the files count for; the agent's current one when null") });
export const requirementTouchesSchema = z.object({ files: z.array(z.string()).max(2000).describe("Every file the requirement touches: replaces the list") });
export const agentEventSchema = z.object({ agent: z.string().min(1).max(60), session: z.string().min(1).max(200), kind: z.string().min(1).max(60), payload: z.record(z.string(), z.unknown()).default({}) });

export const deliveriesOrderSchema = z.object({ codes: z.array(z.string()).describe("Every open delivery's code, in the new order") });

export const gateSchema = z.object({
  trees: z.record(z.string(), z.string()).default({}),
  commit: z.string().nullable().optional(),
  testFiles: z.record(z.string(), z.string()).default({}),
  testFileLines: z.record(z.string(), z.array(z.string())).default({}),
  testBlocks: z.record(z.string(), z.array(z.string())).default({}),
});

export const docsBuildSchema = z.object({ lang: z.enum(["en", "pt-BR"]).optional(), pdf: z.boolean().default(true), only: z.array(z.enum(DOCUMENT_IDS)).optional(), commit: z.string().nullable().optional() });
export const docsFileSchema = z.object({ document: z.enum(DOCUMENT_IDS), format: z.enum(["md", "html", "pdf"]) });

export const requirementStatusSchema = z.enum(REQUIREMENT_STATUSES).optional();
export const startSchema = z.object({ branch: z.string().nullable().default(null) });
export const testLinkSchema = z.object({ criterion: z.string().describe("Like AC-1"), test: z.string().describe("file::test name, as the test runner reports it in JUnit") });
export const reasonSchema = z.object({ reason: z.string().min(1) });
export const elsewhereSchema = z.object({ note: z.string().nullable().describe("How the criterion is checked outside dev; null removes the note") });

export const referenceSchema = z.object({ reference: z.string().min(1).describe("Where the acceptance was given: a message, an e-mail, a meeting") });
export const unlockSchema = z.object({ reason: z.string().trim().min(1).max(500).optional() });
export const confirmSchema = z.object({ mine: z.boolean().optional().describe("The person confirms a decision recorded as theirs") });
export const mergeSchema = z.object({ into: z.string().min(1).describe("The decision this one is merged into") });
export const overturnSchema = reasonSchema.extend({ by: z.string().min(1).optional().describe("The decision that replaces it") });
