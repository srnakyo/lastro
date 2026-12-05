import { PROJECT_PAGE_SIZES, type ProjectView } from "@lastro/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FolderKanban, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Pager } from "@/components/common/pager";
import { PageHeader } from "@/components/page-header";
import { NewProjectDialog } from "@/components/projects/new-project-dialog";
import { ProjectCard } from "@/components/projects/project-card";
import { projectsSearchSchema, toAddress, viewOf, withDefaults, type ProjectsSearch } from "@/components/projects/projects-search";
import { ProjectsTable } from "@/components/projects/projects-table";
import { ProjectsToolbar } from "@/components/projects/projects-toolbar";
import { EmptyState } from "@/components/states";
import type { listProjectsPage } from "@/fns/projects";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { projectsPageQuery } from "@/hooks/queries";
import { usePreference } from "@/hooks/use-preference";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/")({
  validateSearch: (s) => projectsSearchSchema.parse(s),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(projectsPageQuery(withDefaults(deps, viewOf(context.viewer.preferences.projectsView)))),
  component: Home,
});

type Page = NonNullable<Awaited<ReturnType<typeof listProjectsPage>>>;

function NoMatch({ onClear }: { onClear: () => void }) {
  const { t } = useI18n();
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <SearchX className="size-6 text-muted-foreground" />
      <p className="text-[13px] text-muted-foreground">{t("projects.none")}</p>
      <Button variant="outline" size="sm" onClick={onClear}>
        {t("projects.clear")}
      </Button>
    </Card>
  );
}

/** Cards, with the pager in a bar of its own under them; or a table, with the pager at its foot. */
function Results({ data, view, pager }: { data: Page; view: ProjectView; pager: ReactNode }) {
  if (view === "table")
    return (
      <Card className="overflow-hidden">
        <ProjectsTable projects={data.items} />
        {pager}
      </Card>
    );
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.items.map((p) => (
          <ProjectCard key={p.key} project={p} />
        ))}
      </div>
      {/* The bar goes away with the pager when everything fits on one page. */}
      <div className="overflow-hidden rounded-xl border bg-card empty:hidden [&>div]:border-t-0">{pager}</div>
    </>
  );
}

/** The projects of the workspace: searched, filtered by gate, sorted, as cards or a table, a page at a time. */
function Home() {
  const { t } = useI18n();
  const { viewer } = Route.useRouteContext();
  const view = viewOf(viewer.preferences.projectsView);
  const search = withDefaults(Route.useSearch(), view);
  const navigate = useNavigate({ from: Route.fullPath });
  const savePreference = usePreference();
  const go = (next: Partial<ProjectsSearch>, as: ProjectView = view) => void navigate({ search: toAddress({ ...search, ...next }, as), replace: true });
  const changeView = async (as: ProjectView) => {
    go({ page: 1, size: PROJECT_PAGE_SIZES[as][0] }, as);
    await savePreference("lastro_projects_view", as);
  };
  const { data, isFetching } = useQuery(projectsPageQuery(search));
  const header = <PageHeader title={t("home.title")} description={t("home.lead", { workspace: viewer.workspace?.name ?? "" })} actions={<NewProjectDialog />} />;
  if (data === null || (data && data.counts.all === 0 && !search.q))
    return (
      <>
        {header}
        <EmptyState icon={<FolderKanban />} title={t("home.empty.title")} body={t("home.empty.body")} action={<NewProjectDialog />} />
      </>
    );
  return (
    <>
      {header}
      <div className="grid gap-4">
        <ProjectsToolbar search={search} counts={data?.counts} view={view} onSearch={go} onView={(as) => void changeView(as)} />
        <div className={cn("grid gap-4", isFetching && "opacity-70 transition-opacity")}>
          {!data ? (
            <Skeleton className="h-[220px] w-full" />
          ) : data.items.length === 0 ? (
            <NoMatch onClear={() => go({ q: "", filter: "all", page: 1 })} />
          ) : (
            <Results data={data} view={view} pager={<Pager page={data.page} pages={data.pages} size={data.size} total={data.total} onPage={(page) => go({ page })} sizes={PROJECT_PAGE_SIZES[view]} onSize={(size) => go({ size, page: 1 })} />} />
          )}
        </div>
      </div>
    </>
  );
}
