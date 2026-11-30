import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { listSystemDiagrams } from "@/fns/diagrams";
import { getDiagrams, getRequirementQa, getRun, listRuns, listTests, listUncovered } from "@/fns/runs";

export const runsQuery = (key: string) => queryOptions({ queryKey: ["project", key, "runs"], queryFn: () => listRuns({ data: { key } }) });
export const runQuery = (key: string, id: string) => queryOptions({ queryKey: ["project", key, "run", id], queryFn: () => getRun({ data: { key, id } }) });
export interface TestsSearch {
  filter: "all" | "passing" | "failing" | "flaky" | "orphan";
  q: string;
  page: number;
}

/** One page of the tests screen; the previous page stays on screen while the next one loads. */
export const testsQuery = (key: string, search: TestsSearch) =>
  queryOptions({ queryKey: ["project", key, "tests", search], queryFn: () => listTests({ data: { key, ...search } }), placeholderData: keepPreviousData });
export const uncoveredQuery = (key: string) => queryOptions({ queryKey: ["project", key, "tests", "uncovered"], queryFn: () => listUncovered({ data: { key } }) });

export type RunListItem = Awaited<ReturnType<typeof listRuns>>[number];
export type RunDetail = Awaited<ReturnType<typeof getRun>>;
export type TestItem = Awaited<ReturnType<typeof listTests>>["items"][number];

export const requirementQaQuery = (key: string, code: string) => queryOptions({ queryKey: ["project", key, "requirement", code, "qa"], queryFn: () => getRequirementQa({ data: { key, code } }) });
export const systemDiagramsQuery = (key: string) => queryOptions({ queryKey: ["project", key, "diagrams", "system"], queryFn: () => listSystemDiagrams({ data: { key } }) });
export const diagramsQuery = (key: string) => queryOptions({ queryKey: ["project", key, "diagrams"], queryFn: () => getDiagrams({ data: { key } }) });
export type RequirementQa = Awaited<ReturnType<typeof getRequirementQa>>;
