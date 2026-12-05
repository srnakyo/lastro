import { CircleCheck, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { DeliveryDetail } from "@/hooks/delivery-queries";
import { useI18n } from "@/lib/i18n";
import { ConditionList } from "./condition-list";
import { DeliveryMoves } from "./delivery-moves";
import { percentOf, stageHelp, stageLabel } from "./labels";

type Now = Pick<DeliveryDetail, "code" | "stage" | "loop" | "ready" | "rejected" | "now" | "conditions" | "stages">;

/** Where the delivery is: the stage, while building the wave, and the state that decides the next move. */
function NowHeading({ delivery }: { delivery: Now }) {
  const { t } = useI18n();
  const step = delivery.stages.find((s) => s.position === "current");
  const pct = step ? percentOf(step.progress) : 100;
  return (
    <div className="grid gap-2">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">{t("dlv.now")}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[19px] font-bold tracking-tight">{stageLabel(t, delivery.stage)}</h2>
        {step && <span className="text-[12.5px] tabular-nums text-muted-foreground">{t("dlv.progress", step.progress)} · {pct}%</span>}
      </div>
      <p className="max-w-[72ch] text-[13px] leading-relaxed text-muted-foreground">{stageHelp(t, delivery.stage)}</p>
      {delivery.now.wave !== null && delivery.now.items.length > 0 && (
        <p className="font-mono text-[12.5px] font-medium">{t("dlv.wave.now", { n: delivery.now.wave, items: delivery.now.items.join(", ") })}</p>
      )}
      {step && <Progress value={pct} tone={delivery.rejected ? "danger" : "primary"} className="mt-1" />}
    </div>
  );
}

/** The verdict on the stage: it can move on, or a failure opens the next loop. */
function NowState({ delivery }: { delivery: Now }) {
  const { t } = useI18n();
  if (delivery.rejected)
    return (
      <p className="flex items-start gap-2 text-[13px] font-medium text-destructive">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {t("dlv.rejected", { n: delivery.loop + 1 })}
      </p>
    );
  if (delivery.ready)
    return (
      <p className="flex items-start gap-2 text-[13px] font-medium text-success">
        <CircleCheck className="mt-0.5 size-4 shrink-0" /> {t("dlv.ready", { stage: stageLabel(t, delivery.stage) })}
      </p>
    );
  return null;
}

/** NOW and MISSING: the one card that says what is being done and what still holds the stage. */
export function NowCard({ projectKey, delivery }: { projectKey: string; delivery: Now }) {
  const { t } = useI18n();
  if (delivery.stage === "done")
    return (
      <Card className="flex items-center gap-3 border-success/40 bg-success/5 p-5">
        <CircleCheck className="size-6 text-success" />
        <div>
          <p className="text-[15px] font-semibold">{t("dlv.done")}</p>
          <p className="text-[13px] text-muted-foreground">{stageHelp(t, "done")}</p>
        </div>
      </Card>
    );
  return (
    <Card className="grid gap-5 p-5">
      <NowHeading delivery={delivery} />
      <ConditionList conditions={delivery.conditions} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <div className="min-w-0 flex-1">
          <NowState delivery={delivery} />
        </div>
        <DeliveryMoves projectKey={projectKey} delivery={delivery} />
      </div>
    </Card>
  );
}
