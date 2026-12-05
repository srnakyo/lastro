import { missingTests, type Blocker, type CriterionCheck, type ProjectConfig } from "@lastro/shared";

export interface BlockerInput {
  type: string;
  fields: Record<string, unknown>;
  citations: { source: string; anchor: string; found: boolean; closest?: string | null; final: boolean; machineTranscript: boolean; confirmed: boolean }[];
  criteria: { code: string; tests: number; testRefs?: string[]; checks?: CriterionCheck | string | null }[];
  questions: { code: string; open: boolean; blocks: boolean }[];
  decisions: { code: string; status: "proposed" | "confirmed" | "overturned" }[];
  hasEvidence: boolean;
}

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === "object") return Object.keys(value).length === 0;
  return false;
}

function specBlockers(input: BlockerInput, config: ProjectConfig): Blocker[] {
  const type = config.types[input.type];
  if (!type) return [{ kind: "unknown_type", detail: input.type, blocks: "specified" }];
  return type.required
    .filter((field) => isEmpty(input.fields[field]))
    .map((field) => ({ kind: "missing_field", detail: field, blocks: "specified" }));
}

/** The latest version of a source counts: a quote must be found in it, and a machine transcript confirmed. */
function originBlockers(input: BlockerInput): Blocker[] {
  return input.citations.flatMap((c): Blocker[] => {
    const where = `${c.source} ${c.anchor}`;
    const out: Blocker[] = [];
    if (!c.found) out.push({ kind: "invalid_quote", detail: c.closest ? `${where} (closest passage: ${c.closest})` : where, blocks: "specified" });
    if (c.machineTranscript && !c.confirmed) out.push({ kind: "unconfirmed_transcript", detail: where, blocks: "specified" });
    return out;
  });
}

/** The test levels the criteria ask (by where they show) that their tests do not cover yet. */
function levelBlockers(input: BlockerInput, config: ProjectConfig): Blocker[] {
  // Not strict: the levels are suggestions (lastro req work lists them), not a hold on approval.
  if (!config.tests.strict) return [];
  const target = { code: "", type: input.type, criteria: input.criteria.map((c) => ({ code: c.code, tests: c.testRefs ?? [], checks: c.checks ?? null })) };
  return missingTests(target, config)
    // A criterion with no test at all is already held by criterion_without_test.
    .filter((m) => m.criterion === null || m.hasTests || input.criteria.find((c) => c.code === m.criterion)?.checks)
    .map((m) => ({ kind: "missing_test_level", detail: m.criterion ? `${m.criterion} ${m.level}` : m.level, blocks: "approved" }));
}

/** Everything that holds a requirement back, each with the transition it blocks. */
export function computeBlockers(input: BlockerInput, config: ProjectConfig): Blocker[] {
  return [
    ...specBlockers(input, config),
    ...originBlockers(input),
    ...input.questions
      .filter((q) => q.open && q.blocks)
      .map((q): Blocker => ({ kind: "open_question", detail: q.code, blocks: "specified" })),
    ...input.decisions
      .filter((d) => d.status === "overturned")
      .map((d): Blocker => ({ kind: "decision_overturned", detail: d.code, blocks: "verified" })),
    // Criteria lock on approval and refuse new tests after it: every criterion needs its test before.
    ...input.criteria
      .filter((c) => c.tests === 0)
      .map((c): Blocker => ({ kind: "criterion_without_test", detail: c.code, blocks: "approved" })),
    ...levelBlockers(input, config),
    ...(input.hasEvidence ? [] : [{ kind: "no_evidence", detail: "", blocks: "verified" } as Blocker]),
  ];
}

export function blocksStep(blockers: Blocker[], step: Blocker["blocks"]): Blocker[] {
  const order = ["specified", "approved", "verified"];
  return blockers.filter((b) => order.indexOf(b.blocks) <= order.indexOf(step));
}
