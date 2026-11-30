import type { RequirementStatus } from "@lastro/shared";
import { Card } from "@/components/ui/card";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { StackedBar, STAGE_TONE, STAGES, type Stage } from "./stacked-bar";

const OF: Record<Stage, RequirementStatus[]> = {
  done: ["verified", "previewed", "delivered", "accepted"],
  doing: ["approved", "building", "reopened"],
  specified: ["specified"],
  captured: ["captured"],
};

/** The requirements by stage of the work, from the count per status. */
export function stagesOf(byStatus: Partial<Record<RequirementStatus, number>>): Record<Stage, number> {
  const sum = (list: RequirementStatus[]) => list.reduce((n, s) => n + (byStatus[s] ?? 0), 0);
  return { done: sum(OF.done), doing: sum(OF.doing), specified: sum(OF.specified), captured: sum(OF.captured) };
}

/** How far the implementation is: the share of requirements verified, and where the rest stands. */
export function ImplementationProgress({ byStatus, total }: { byStatus: Partial<Record<RequirementStatus, number>>; total: number }) {
  const { t } = useI18n();
  const parts = stagesOf(byStatus);
  const percent = total ? Math.round((parts.done / total) * 100) : 0;
  return (
    <Card className="mb-4 p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-[14px] font-semibold">{t("progress.title")}</p>
        <p className="tabular text-[13px] text-muted-foreground">
          <span className="text-[22px] font-semibold text-foreground">{percent}%</span> · {t("progress.done", { n: parts.done, total })}
        </p>
      </div>
      <StackedBar parts={parts} total={total} className="h-3.5" label={t("progress.done", { n: parts.done, total })} />
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-muted-foreground">
        {STAGES.map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span className={cn("size-2.5 rounded-[3px]", STAGE_TONE[s])} />
            <span className="tabular font-medium text-foreground">{parts[s]}</span> {t(s === "done" ? "progress.done.label" : (`progress.${s}` as MessageKey))}
          </li>
        ))}
      </ul>
    </Card>
  );
}
