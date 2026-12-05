import { z } from "zod";
import { codeSchema, criterionCodeSchema } from "../codes";
import { CRITERION_CHECKS } from "../enums";
import { plainTestRef } from "../test-levels";

export const citationInputSchema = z.object({
  source: codeSchema("SRC"),
  anchor: z.string().min(1),
  label: z.string().optional(),
  quote: z.string().min(1),
});

/** One line for the dev: how to check a criterion outside dev (staging, production). Its tests run in dev. */
export const elsewhereSchema = z.string().trim().min(1).max(500);

/**
 * An acceptance criterion, best written as a script: what the person (or the system) does and what must show,
 * and where it shows (screen, rule, data), which decides the test. `text` alone still works; with `does` and
 * `shows` and no text, the text is "does → shows".
 */
export const criterionInputSchema = z.object({
  code: criterionCodeSchema,
  text: z.string().min(1).optional(),
  // Nullish: a criterion read back (null where it has no script yet) can be sent again as it is.
  does: z.string().trim().min(1).nullish(),
  shows: z.string().trim().min(1).nullish(),
  checks: z.enum(CRITERION_CHECKS).nullish(),
  tests: z.array(z.string().min(1).transform(plainTestRef)).default([]),
  elsewhere: elsewhereSchema.nullable().optional(),
});
export type CriterionInput = z.output<typeof criterionInputSchema>;

/** A criterion's text: the one written, or its script as "does → shows". Null when it has neither. */
export function criterionText(c: { text?: string | null; does?: string | null; shows?: string | null }): string | null {
  if (c.text?.trim()) return c.text.trim();
  if (c.does && c.shows) return `${c.does} → ${c.shows}`;
  return null;
}

export const exampleSchema = z.object({ given: z.string().min(1), expect: z.string().min(1) });

export const requirementFieldsSchema = z.object({
  title: z.string().min(1),
  type: z.string().min(1),
  statement: z.string().min(1),
  package: codeSchema("PKG").optional(),
  where: z.string().optional(),
  who: z.object({ sees: z.array(z.string()).optional(), uses: z.array(z.string()).optional(), scope: z.string().optional() }).optional(),
  dataSource: z.string().optional(),
  period: z.string().optional(),
  reach: z.record(z.string(), z.unknown()).optional(),
  whenMissing: z.string().optional(),
  examples: z.array(exampleSchema),
  visualRefs: z.array(z.string()),
  dependsOn: z.array(codeSchema("REQ")),
});

/** Creation fills list fields with empty defaults; updates never do, so they only touch what was sent. */
export const requirementInputSchema = requirementFieldsSchema.extend({
  examples: z.array(exampleSchema).default([]),
  visualRefs: z.array(z.string()).default([]),
  dependsOn: z.array(codeSchema("REQ")).default([]),
  code: codeSchema("REQ").optional(),
  citations: z.array(citationInputSchema).min(1),
  criteria: z.array(criterionInputSchema).min(1),
});
export type RequirementInput = z.input<typeof requirementInputSchema>;
export type RequirementData = z.output<typeof requirementInputSchema>;

export const requirementUpdateSchema = requirementFieldsSchema.partial().extend({
  citations: z.array(citationInputSchema).min(1).optional(),
  criteria: z.array(criterionInputSchema).min(1).optional(),
  /** Why the spec changes. After approval each change is a revision of the requirement, kept with this reason. */
  reason: z.string().trim().min(1).max(500).optional(),
});
export type RequirementUpdate = z.input<typeof requirementUpdateSchema>;
export type RequirementUpdateData = z.output<typeof requirementUpdateSchema>;
