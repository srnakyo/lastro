import { criterionText, type RequirementUpdateData } from "@lastro/shared";
import type { RequirementGraph } from "./graph";

/** The spec of a stored requirement, in the shape of an update, so both can be compared field by field. */
export function currentSpec(graph: RequirementGraph & { dependsOn?: { dependsOn: { code: string } }[] }) {
  return {
    title: graph.title,
    type: graph.type,
    statement: graph.statement,
    package: graph.package?.code,
    where: graph.where ?? undefined,
    who: graph.who ?? undefined,
    dataSource: graph.dataSource ?? undefined,
    period: graph.period ?? undefined,
    reach: graph.reach ?? undefined,
    whenMissing: graph.whenMissing ?? undefined,
    examples: graph.examples,
    visualRefs: graph.visualRefs,
    dependsOn: graph.dependsOn?.map((d) => d.dependsOn.code).sort(),
    citations: graph.citations.map((c) => ({ source: c.source.code, anchor: c.anchor, label: c.label ?? undefined, quote: c.quote })),
    criteria: graph.criteria.map((c) => ({ code: c.code, text: c.text, does: c.does ?? undefined, shows: c.shows ?? undefined, checks: c.checks ?? undefined, tests: testSet(c.tests.map((t) => t.testRef)) })),
  };
}

/** Stable JSON: object keys sorted, undefined dropped, so equal values compare equal whatever their key order. */
function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b))) : v,
  );
}

/** A criterion's tests as the lock sees them: a set, so their order is not a change (criterionHash sorts too). */
const testSet = (tests: string[]) => [...new Set(tests)].sort();

/** An update's value in the same shape as the stored one: dependencies and each criterion's tests as sets. */
function comparable(key: string, value: unknown): unknown {
  if (key === "dependsOn") return [...(value as string[])].sort();
  // The note for another environment (elsewhere) is not the spec: changing it reopens nothing.
  if (key === "criteria") return (value as { code: string; text?: string; does?: string; shows?: string; checks?: string; tests?: string[] }[]).map((c) => ({ code: c.code, text: criterionText(c) ?? undefined, does: c.does, shows: c.shows, checks: c.checks, tests: testSet(c.tests ?? []) }));
  return value;
}

/** The fields of an update that differ from what is stored. An empty list means the update changes nothing. */
export function changedFields(graph: RequirementGraph, input: RequirementUpdateData): string[] {
  const now = currentSpec(graph) as Record<string, unknown>;
  return Object.entries(input)
    // The reason of a change is about the change, not the spec.
    .filter(([key, value]) => key !== "reason" && value !== undefined && stable(comparable(key, value)) !== stable(now[key]))
    .map(([key]) => key);
}
