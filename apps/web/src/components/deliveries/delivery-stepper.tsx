import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { percentOf, stageLabel } from "./labels";

type Step = DeliveryDetail["stages"][number];

/** One stage on the line: its name, a bar of what is done, and whether it is behind, here or ahead. */
function StepItem({ step, rejected }: { step: Step; rejected: boolean }) {
  const { t } = useI18n();
  const pct = percentOf(step.progress);
  const here = step.position === "current";
  const done = step.position === "done";
  return (
    <li className={cn("grid min-w-0 gap-1.5 rounded-lg px-2.5 py-2", here && "bg-primary/8 ring-1 ring-primary/40")} aria-current={here ? "step" : undefined}>
      <div className="flex min-w-0 items-start gap-1.5">
        <span
          className={cn(
            "mt-px grid size-4.5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold",
            done && "border-success bg-success text-white",
            here && (rejected ? "border-destructive bg-destructive text-white" : "border-primary bg-primary text-primary-foreground"),
            !done && !here && "border-border text-muted-foreground",
          )}
        >
          {done && <Check className="size-3" strokeWidth={3} />}
        </span>
        <span className={cn("line-clamp-2 text-[12.5px] font-medium leading-tight", !done && !here && "text-muted-foreground")}>{stageLabel(t, step.stage)}</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-[width] duration-500", done ? "bg-success" : here ? (rejected ? "bg-destructive" : "bg-primary") : "bg-muted-foreground/30")} style={{ width: `${step.position === "upcoming" ? 0 : pct}%` }} />
      </div>
      <span className="text-[11px] tabular-nums text-muted-foreground">{step.position === "upcoming" ? "–" : `${pct}%`}</span>
    </li>
  );
}

/** A group of stages under its label: the ones done once, the ones done again each loop. */
function StepGroup({ label, steps, rejected, className }: { label: string; steps: Step[]; rejected: boolean; className?: string }) {
  return (
    <div className={cn("grid min-w-0 content-start gap-2", className)}>
      <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <ol className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:[&>li]:flex-1">
        {steps.map((s) => (
          <StepItem key={s.stage} step={s} rejected={rejected} />
        ))}
      </ol>
    </div>
  );
}

/** The delivery's line: scope and criteria once, then plan → production again on each loop. */
export function DeliveryStepper({ delivery }: { delivery: Pick<DeliveryDetail, "stages" | "loop" | "rejected"> }) {
  const { t } = useI18n();
  const once = delivery.stages.filter((s) => !s.loops);
  const each = delivery.stages.filter((s) => s.loops);
  return (
    <Card className="grid gap-3 p-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,6fr)] lg:gap-0 lg:divide-x">
      <StepGroup label={t("dlv.once")} steps={once} rejected={delivery.rejected} className="lg:pr-2" />
      <StepGroup label={`${t("dlv.eachLoop")} · ${t("dlv.loop", { n: delivery.loop })}`} steps={each} rejected={delivery.rejected} className="lg:pl-2" />
    </Card>
  );
}
