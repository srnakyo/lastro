import { Check, Circle, X } from "lucide-react";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { conditionLabel } from "./labels";

type Condition = DeliveryDetail["conditions"][number];

/** One condition: done, failed, or still missing. */
export function ConditionLine({ condition }: { condition: Condition }) {
  const { t } = useI18n();
  const Icon = condition.failed ? X : condition.done ? Check : Circle;
  return (
    <li className="flex items-start gap-2 text-[13px] leading-snug">
      <Icon className={cn("mt-0.5 size-3.5 shrink-0", condition.failed ? "text-destructive" : condition.done ? "text-success" : "text-muted-foreground")} strokeWidth={condition.done || condition.failed ? 3 : 2} />
      <span className={cn(condition.done && "text-muted-foreground", condition.failed && "font-medium text-destructive")}>{conditionLabel(t, condition)}</span>
    </li>
  );
}

/** What the stage still misses (failed first), then what is already done. */
export function ConditionList({ conditions }: { conditions: Condition[] }) {
  const { t } = useI18n();
  const missing = conditions.filter((c) => !c.done).sort((a, b) => Number(!!b.failed) - Number(!!a.failed));
  const done = conditions.filter((c) => c.done);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="min-w-0">
        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {t("dlv.missing")} · {missing.length}
        </h3>
        {missing.length === 0 ? <p className="text-[13px] text-success">{t("dlv.nothingMissing")}</p> : <ul className="grid gap-1.5">{missing.map((c, i) => <ConditionLine key={`${c.key}-${c.detail ?? i}`} condition={c} />)}</ul>}
      </section>
      {done.length > 0 && (
        <section className="min-w-0">
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {t("dlv.doneList")} · {done.length}
          </h3>
          <ul className="grid gap-1.5">{done.map((c, i) => <ConditionLine key={`${c.key}-${c.detail ?? i}`} condition={c} />)}</ul>
        </section>
      )}
    </div>
  );
}
