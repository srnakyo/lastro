import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, FlaskConical, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Pager } from "@/components/common/pager";
import { KpiCard } from "@/components/kpi-card";
import { PageHeader } from "@/components/page-header";
import { TestsTable } from "@/components/quality/tests-table";
import { UncoveredCard } from "@/components/quality/uncovered-card";
import { EmptyState } from "@/components/states";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { testsQuery, uncoveredQuery, type TestsSearch } from "@/hooks/run-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FILTERS = ["all", "passing", "failing", "flaky", "orphan"] as const;
type Filter = (typeof FILTERS)[number];

const searchSchema = z.object({ filter: z.enum(FILTERS).optional(), q: z.string().optional(), page: z.number().int().min(1).optional() });

export const Route = createFileRoute("/_app/projects/$key/tests")({
  validateSearch: (s) => searchSchema.parse(s),
  component: Tests,
});

/** The search box: it asks the server once the typing pauses, not on every key. */
function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const { t } = useI18n();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const timer = setTimeout(() => onChange(text), 300);
    return () => clearTimeout(timer);
  }, [text, value, onChange]);
  return <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("tests.search")} className="ml-auto h-8 w-full max-w-[260px]" />;
}

function FilterTabs({ filter, counts, onFilter }: { filter: Filter; counts: Record<Filter, number> | undefined; onFilter: (f: Filter) => void }) {
  const { t } = useI18n();
  const labels: Record<Filter, string> = { all: t("tests.filter.all"), passing: t("tests.passing"), failing: t("tests.failing"), flaky: t("tests.flaky"), orphan: t("tests.orphan") };
  return (
    <div className="flex flex-wrap gap-1 rounded-md bg-muted p-0.5" role="tablist">
      {FILTERS.map((f) => (
        <button key={f} role="tab" aria-selected={filter === f} onClick={() => onFilter(f)} className={cn("rounded px-2.5 py-1 text-[12.5px] font-medium text-muted-foreground transition-colors", filter === f && "bg-card text-foreground shadow-sm")}>
          {labels[f]} <span className="tabular ml-1 text-muted-foreground">{counts?.[f] ?? "…"}</span>
        </button>
      ))}
    </div>
  );
}

function Kpis({ counts }: { counts: Record<Filter, number> }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <KpiCard label={t("tests.total")} value={counts.all} icon={<FlaskConical />} tone="primary" />
      <KpiCard label={t("tests.passing")} value={counts.passing} icon={<CheckCircle2 />} tone="success" />
      <KpiCard label={t("tests.failing")} value={counts.failing} icon={<XCircle />} tone={counts.failing ? "danger" : "neutral"} />
      <KpiCard label={t("tests.flaky")} value={counts.flaky} hint={t("tests.flaky.hint")} icon={<AlertTriangle />} tone={counts.flaky ? "warning" : "neutral"} />
    </div>
  );
}

/** Every test seen in a run, one page at a time: thousands of tests never load or draw at once. */
function Tests() {
  const { t } = useI18n();
  const { key } = Route.useParams();
  const raw = Route.useSearch();
  const search: TestsSearch = { filter: raw.filter ?? "all", q: raw.q ?? "", page: raw.page ?? 1 };
  const navigate = useNavigate({ from: Route.fullPath });
  const go = (next: Partial<TestsSearch>) => {
    const s = { ...search, ...next };
    void navigate({ search: { ...(s.filter === "all" ? {} : { filter: s.filter }), ...(s.q ? { q: s.q } : {}), ...(s.page > 1 ? { page: s.page } : {}) }, replace: true });
  };
  const { data, isFetching } = useQuery(testsQuery(key, search));
  const uncovered = useQuery(uncoveredQuery(key)).data;
  if (data && data.counts.all === 0) return <><PageHeader title={t("nav.tests")} description={t("tests.lead")} /><EmptyState icon={<FlaskConical />} title={t("tests.empty")} body={t("tests.empty.body")} /></>;
  return (
    <>
      <PageHeader title={t("nav.tests")} description={t("tests.lead")} />
      <div className="grid gap-5">
        {data ? <Kpis counts={data.counts} /> : <Skeleton className="h-[92px] w-full" />}
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px] [&>*]:min-w-0">
          <Card className={cn(isFetching && "opacity-70 transition-opacity")}>
            <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
              <FilterTabs filter={search.filter} counts={data?.counts} onFilter={(filter) => go({ filter, page: 1 })} />
              <SearchBox value={search.q} onChange={(q) => go({ q, page: 1 })} />
            </div>
            {!data ? <div className="grid gap-2 p-5">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : data.items.length === 0 ? <p className="px-5 py-6 text-[13px] text-muted-foreground">{t("tests.none")}</p> : <TestsTable projectKey={key} tests={data.items} />}
            {data && <Pager page={data.page} pages={data.pages} size={data.size} total={data.total} onPage={(page) => go({ page })} />}
          </Card>
          {uncovered && <UncoveredCard projectKey={key} total={uncovered.total} criteria={uncovered.first} />}
        </div>
      </div>
    </>
  );
}
