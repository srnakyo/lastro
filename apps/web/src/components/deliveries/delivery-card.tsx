import { Link } from "@tanstack/react-router";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { DeliverySummary } from "@/hooks/delivery-queries";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { conditionLabel, percentOf, stageLabel } from "./labels";

const SHOWN = 3;

/** The line of a delivery in small: one segment per stage, the current one lit. */
function MiniLine({ delivery }: { delivery: DeliverySummary }) {
  const { t } = useI18n();
  return (
    <ol className="flex gap-1" aria-label={stageLabel(t, delivery.stage)}>
      {delivery.stages.map((s) => (
        <li key={s.stage} title={stageLabel(t, s.stage)} className={cn("h-1.5 flex-1 rounded-full", s.position === "done" ? "bg-success" : s.position === "current" ? (delivery.rejected ? "bg-destructive" : "bg-primary") : "bg-muted")} />
      ))}
    </ol>
  );
}

/** A delivery on the board: where it is now, what it still misses, and its loop. */
export function DeliveryCard({ projectKey, delivery }: { projectKey: string; delivery: DeliverySummary }) {
  const { t, lang } = useI18n();
  const current = delivery.stages.find((s) => s.position === "current");
  const missing = delivery.missing.slice(0, SHOWN);
  return (
    <Link to="/projects/$key/deliveries/$code" params={{ key: projectKey, code: delivery.code }} className="group block focus-visible:outline-none">
      <Card className="grid h-full gap-3 p-4 transition-colors group-hover:border-primary/50 group-focus-visible:ring-2 group-focus-visible:ring-ring">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[11.5px] text-muted-foreground">{delivery.code}</p>
            <h3 className="text-[15px] font-semibold leading-snug">{delivery.title}</h3>
          </div>
          <Badge tone={delivery.loop > 1 ? "warning" : "neutral"}>{t("dlv.loop", { n: delivery.loop })}</Badge>
        </div>
        <div className="grid gap-1">
          <MiniLine delivery={delivery} />
          <p className="flex justify-between text-[11.5px] tabular-nums text-muted-foreground">
            <span>{t("dlv.overall.step", delivery.progress)}</span>
            <span className="font-semibold text-foreground">{delivery.progress.percent}%</span>
          </p>
        </div>
        <div className="grid gap-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">{t("dlv.now")}</p>
          <p className="flex items-baseline justify-between gap-2 text-[13.5px] font-medium">
            <span>{stageLabel(t, delivery.stage)}</span>
            {current && <span className="text-[12px] font-normal tabular-nums text-muted-foreground">{percentOf(current.progress)}%</span>}
          </p>
          {delivery.now.wave !== null && <p className="font-mono text-[12px] text-muted-foreground">{t("dlv.wave.now", { n: delivery.now.wave, items: delivery.now.items.join(", ") })}</p>}
        </div>
        {delivery.stage !== "done" && (
          <div className="grid gap-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t("dlv.missing")} · {delivery.missing.length}</p>
            {delivery.rejected && (
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-destructive">
                <TriangleAlert className="size-3.5" /> {t("dlv.rejected", { n: delivery.loop + 1 })}
              </p>
            )}
            {missing.length === 0 && !delivery.rejected && <p className="text-[12.5px] text-success">{t("dlv.ready", { stage: stageLabel(t, delivery.stage) })}</p>}
            <ul className="grid gap-0.5 text-[12.5px] text-muted-foreground">
              {missing.map((c, i) => (
                <li key={`${c.key}-${c.detail ?? i}`} className={cn("truncate", c.failed && "text-destructive")}>
                  · {conditionLabel(t, c)}
                </li>
              ))}
              {delivery.missing.length > SHOWN && <li>· +{delivery.missing.length - SHOWN}</li>}
            </ul>
          </div>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 border-t pt-3 text-[12px] text-muted-foreground">
          <span>{t("dlv.board.updated", { when: formatDateTime(delivery.lastEvent?.at ?? delivery.updatedAt, lang) })}</span>
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            {t("dlv.board.open.link")} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </Card>
    </Link>
  );
}
