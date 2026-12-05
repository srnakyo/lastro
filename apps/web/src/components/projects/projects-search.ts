import { PROJECT_FILTERS, PROJECT_PAGE_SIZES, PROJECT_SORTS, PROJECT_VIEWS, type ProjectFilter, type ProjectSort, type ProjectView } from "@lastro/shared";
import { z } from "zod";

/** What the page asks for, every field filled. */
export interface ProjectsSearch {
  q: string;
  filter: ProjectFilter;
  sort: ProjectSort;
  page: number;
  size: number;
}

/** What the address may carry; anything else is dropped instead of failing the page. */
export const projectsSearchSchema = z.object({
  q: z.string().max(100).optional().catch(undefined),
  filter: z.enum(PROJECT_FILTERS).optional().catch(undefined),
  sort: z.enum(PROJECT_SORTS).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  size: z.number().int().min(1).max(100).optional().catch(undefined),
});
export type ProjectsAddress = z.infer<typeof projectsSearchSchema>;

/** Table or cards, as the person last chose; the table until they pick the cards. */
export function viewOf(saved: string | null | undefined): ProjectView {
  return PROJECT_VIEWS.find((v) => v === saved) ?? "table";
}

const defaultSize = (view: ProjectView) => PROJECT_PAGE_SIZES[view][0] ?? 12;

/** The address filled with the defaults of the view. */
export function withDefaults(address: ProjectsAddress, view: ProjectView): ProjectsSearch {
  return { q: address.q ?? "", filter: address.filter ?? "all", sort: address.sort ?? "name", page: address.page ?? 1, size: address.size ?? defaultSize(view) };
}

/** The address of a search: only what differs from the defaults, so a plain visit stays "/". */
export function toAddress(search: ProjectsSearch, view: ProjectView): ProjectsAddress {
  return {
    ...(search.q ? { q: search.q } : {}),
    ...(search.filter !== "all" ? { filter: search.filter } : {}),
    ...(search.sort !== "name" ? { sort: search.sort } : {}),
    ...(search.page > 1 ? { page: search.page } : {}),
    ...(search.size !== defaultSize(view) ? { size: search.size } : {}),
  };
}
