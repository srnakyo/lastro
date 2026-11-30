import type { RequirementStatus } from "@lastro/shared";
import { Link } from "@tanstack/react-router";
import { StackedBar, STAGE_TONE, type Stage } from "@/components/overview/stacked-bar";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface Item {
  code: string;
  title: string;
  status: RequirementStatus;
  module: string;
}

const STAGE_OF: Partial<Record<RequirementStatus, Stage>> = {
  verified: "done", previewed: "done", delivered: "done", accepted: "done",
  approved: "doing", building: "doing", reopened: "doing",
  specified: "specified", captured: "captured",
};

const stageOf = (s: RequirementStatus): Stage => STAGE_OF[s] ?? "captured";

/**
 * The system by its parts: one box per module (the folder its requirements touch, or the document they came
 * from), with its progress and each requirement as a small square colored by how far it went. Plain HTML, so a
 * project with hundreds of requirements draws at once.
 */
export function ModuleMap({ projectKey, requirements }: { projectKey: string; requirements: Item[] }) {
  const { t } = useI18n();
  const groups = new Map<string, Item[]>();
  for (const r of requirements) groups.set(r.module, [...(groups.get(r.module) ?? []), r]);
  const modules = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {modules.map(([name, items]) => {
        const parts = { done: 0, doing: 0, specified: 0, captured: 0 };
        for (const r of items) parts[stageOf(r.status)] += 1;
        return (
          <section key={name} className="rounded-lg border p-3.5" aria-label={name}>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h3 className="truncate text-[13px] font-semibold">{name}</h3>
              <span className="tabular shrink-0 text-[12px] text-muted-foreground">{t("overview.modules.done", { done: parts.done, total: items.length })}</span>
            </div>
            <StackedBar parts={parts} total={items.length} label={t("overview.modules.done", { done: parts.done, total: items.length })} />
            <div className="mt-2.5 flex flex-wrap gap-1">
              {items.map((r) => (
                <Link key={r.code} to="/projects/$key/requirements/$code" params={{ key: projectKey, code: r.code }} title={`${r.code} · ${r.title}`} aria-label={`${r.code} · ${r.title}`} className={cn("size-3 rounded-[3px] transition-transform hover:scale-125", STAGE_TONE[stageOf(r.status)])} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
