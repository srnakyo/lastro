import { PROJECT_FILTERS, PROJECT_SORTS, PROJECT_VIEWS, type ProjectFilter, type ProjectSort, type ProjectView } from "@lastro/shared";
import { LayoutGrid, Rows3 } from "lucide-react";
import { SearchBox } from "@/components/common/search-box";
import { Select } from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { ProjectsSearch } from "./projects-search";

function FilterTabs({ filter, counts, onFilter }: { filter: ProjectFilter; counts: Record<ProjectFilter, number> | undefined; onFilter: (f: ProjectFilter) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex w-full gap-0.5 overflow-x-auto rounded-md bg-muted p-0.5 sm:w-auto" role="tablist" aria-label={t("projects.filter.label")}>
      {PROJECT_FILTERS.map((f) => (
        <button key={f} type="button" role="tab" aria-selected={filter === f} onClick={() => onFilter(f)} className={cn("flex-1 whitespace-nowrap rounded px-2 py-1 text-[12.5px] font-medium text-muted-foreground transition-colors sm:flex-none sm:px-2.5", filter === f && "bg-card text-foreground shadow-sm")}>
          {t(`projects.filter.${f}`)} <span className="tabular ml-1 text-muted-foreground">{counts?.[f] ?? "…"}</span>
        </button>
      ))}
    </div>
  );
}

function SortSelect({ sort, onSort }: { sort: ProjectSort; onSort: (s: ProjectSort) => void }) {
  const { t } = useI18n();
  return (
    <Select value={sort} onChange={(e) => onSort(e.target.value as ProjectSort)} aria-label={t("projects.sort.label")} className="flex-1 sm:w-[160px] sm:flex-none [&_select]:h-8 [&_select]:text-[12.5px]">
      {PROJECT_SORTS.map((s) => (
        <option key={s} value={s}>
          {t(`projects.sort.${s}`)}
        </option>
      ))}
    </Select>
  );
}

const VIEW_ICONS = { cards: LayoutGrid, table: Rows3 } as const;

function ViewToggle({ view, onView }: { view: ProjectView; onView: (v: ProjectView) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex gap-0.5 rounded-md bg-muted p-0.5" role="radiogroup" aria-label={t("projects.view.label")}>
      {PROJECT_VIEWS.map((v) => {
        const Icon = VIEW_ICONS[v];
        return (
          <Tooltip key={v} content={t(`projects.view.${v}`)}>
            <button type="button" role="radio" aria-checked={view === v} aria-label={t(`projects.view.${v}`)} onClick={() => view !== v && onView(v)} className={cn("grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:text-foreground", view === v && "bg-card text-foreground shadow-sm")}>
              <Icon className="size-4" />
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

interface ToolbarProps {
  search: ProjectsSearch;
  counts: Record<ProjectFilter, number> | undefined;
  view: ProjectView;
  onSearch: (next: Partial<ProjectsSearch>) => void;
  onView: (view: ProjectView) => void;
}

/** Above the projects: the gate filter with its counts, the search, the order and cards or table. */
export function ProjectsToolbar({ search, counts, view, onSearch, onView }: ToolbarProps) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <FilterTabs filter={search.filter} counts={counts} onFilter={(filter) => onSearch({ filter, page: 1 })} />
      <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
        <SearchBox value={search.q} onChange={(q) => onSearch({ q, page: 1 })} placeholder={t("projects.search")} className="w-full sm:w-[280px]" />
        <SortSelect sort={search.sort} onSort={(sort) => onSearch({ sort, page: 1 })} />
        <ViewToggle view={view} onView={onView} />
      </div>
    </div>
  );
}
