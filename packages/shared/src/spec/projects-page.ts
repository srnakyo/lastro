import { z } from "zod";

/** The projects page shows them by the state of their gate: all, failing, passing, or never verified. */
export const PROJECT_FILTERS = ["all", "failing", "passing", "no_runs"] as const;
export type ProjectFilter = (typeof PROJECT_FILTERS)[number];

/** By name, by the latest run, the most pending first, or the least covered first. */
export const PROJECT_SORTS = ["name", "activity", "pending", "coverage"] as const;
export type ProjectSort = (typeof PROJECT_SORTS)[number];

/** Cards or a table (the default), each with its own page sizes: the smallest is the default size. */
export const PROJECT_VIEWS = ["cards", "table"] as const;
export type ProjectView = (typeof PROJECT_VIEWS)[number];
export const PROJECT_PAGE_SIZES: Record<ProjectView, readonly number[]> = { cards: [12, 24, 48], table: [25, 50, 100] };

/** One page of the projects of a workspace: searched by name, key or description, filtered, sorted. */
export const projectsPageSchema = z.object({
  q: z.string().trim().max(100).default(""),
  filter: z.enum(PROJECT_FILTERS).default("all"),
  sort: z.enum(PROJECT_SORTS).default("name"),
  page: z.number().int().min(1).default(1),
  size: z.number().int().min(1).max(100).default(12),
});
export type ProjectsPageInput = z.input<typeof projectsPageSchema>;
export type ProjectsPageOptions = z.output<typeof projectsPageSchema>;
