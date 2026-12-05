import { PROJECT_FILTERS, projectsPageSchema, type ProjectFilter, type ProjectSort, type ProjectsPageInput, type ProjectsPageOptions } from "@lastro/shared";
import { workspaceSummaries, type ProjectSummary } from "./workspace";

/** Lowercase and without accents: "logistica" finds "Logística". */
const fold = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const matchesFilter = (p: ProjectSummary, filter: ProjectFilter) => filter === "all" || p.gate === filter;

const byName = (a: ProjectSummary, b: ProjectSummary) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.key.localeCompare(b.key);

const runTime = (p: ProjectSummary) => (p.lastRun ? new Date(p.lastRun.startedAt).getTime() : null);

/** The latest run first; a project never verified goes last. */
function byActivity(a: ProjectSummary, b: ProjectSummary) {
  const [x, y] = [runTime(a), runTime(b)];
  if (x === y) return byName(a, b);
  if (x === null) return 1;
  if (y === null) return -1;
  return y - x;
}

const SORTS: Record<ProjectSort, (a: ProjectSummary, b: ProjectSummary) => number> = {
  name: byName,
  activity: byActivity,
  pending: (a, b) => b.pending - a.pending || byName(a, b),
  // The least covered first, among the projects with something to cover.
  coverage: (a, b) => Number(a.requirements === 0) - Number(b.requirements === 0) || a.coverage - b.coverage || byName(a, b),
};

/**
 * One page of projects: searched by name, key or description (case and accents ignored), the count of each
 * filter over what the search found, then filtered, sorted and cut to the page asked (kept within the pages).
 */
export function pageProjects(all: ProjectSummary[], options: ProjectsPageOptions) {
  const q = fold(options.q);
  const found = q ? all.filter((p) => [p.name, p.key, p.description ?? ""].some((field) => fold(field).includes(q))) : all;
  const counts = Object.fromEntries(PROJECT_FILTERS.map((f) => [f, found.filter((p) => matchesFilter(p, f)).length])) as Record<ProjectFilter, number>;
  const shown = found.filter((p) => matchesFilter(p, options.filter)).sort(SORTS[options.sort]);
  const pages = Math.max(1, Math.ceil(shown.length / options.size));
  const page = Math.min(options.page, pages);
  return { counts, total: shown.length, page, pages, size: options.size, items: shown.slice((page - 1) * options.size, page * options.size) };
}

/** The projects page of a workspace. */
export async function projectsPage(workspaceId: string, raw: ProjectsPageInput = {}) {
  return pageProjects(await workspaceSummaries(workspaceId), projectsPageSchema.parse(raw));
}
