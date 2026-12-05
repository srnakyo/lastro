import { ChevronRight } from "lucide-react";
import type { ScriptStep } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CriterionState } from "./criterion-state";

/** A requirement of a wave: its code and title, how many criteria are done, opening to each criterion and its state. */
export function WaveRequirement({ code, title, built, steps }: { code: string; title: string; built: boolean; steps: ScriptStep[] }) {
  const { t } = useI18n();
  const done = steps.filter((s) => s.state === "done").length;
  return (
    <details className="group rounded-md border bg-card">
      <summary className="flex list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
        <span className={cn("font-mono text-[12px] font-semibold", built ? "text-success" : "text-foreground")}>{code}</span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">{title}</span>
        <span className="flex shrink-0 items-center gap-0.5" aria-hidden>
          {steps.map((s) => (
            <CriterionState key={s.criterion} state={s.state} className="size-3.5" />
          ))}
        </span>
        <span className="shrink-0 text-[11.5px] tabular-nums text-muted-foreground">{t("dlv.waves.criteria", { done, total: steps.length })}</span>
      </summary>
      <ul className="grid gap-1.5 border-t px-3 py-2.5">
        {steps.map((s) => (
          <li key={s.criterion} className="flex items-start gap-2 text-[12.5px]">
            <CriterionState state={s.state} className="mt-0.5" />
            <span className="shrink-0 font-mono text-[11.5px] font-semibold">{s.criterion}</span>
            <span className="min-w-0 text-muted-foreground">{s.shows ?? s.text}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
